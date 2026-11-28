// SPDX-License-Identifier: AGPL-3.0-or-later
vi.mock("@/db/instance", () => ({ getYoutubeRefreshToken: vi.fn() }));
vi.mock("./crypto", () => ({ importEncryptionKey: vi.fn(), decryptRefreshToken: vi.fn() }));
vi.mock("./oauth", () => ({ refreshAccessToken: vi.fn() }));
vi.mock("./videos", () => ({ deleteVideo: vi.fn() }));

const ENV = {
	APP_URL: "https://wspolniak.test",
	SESSION_SECRET: "secret",
	YOUTUBE_CLIENT_ID: "client-123",
	YOUTUBE_CLIENT_SECRET: "secret-456",
	YOUTUBE_TOKEN_ENCRYPTION_KEY: "enc-key",
} as unknown as Env;

/** Cache access tokenu żyje w zasięgu modułu — reset rejestru modułów daje każdemu
 *  testowi świeżą instancję connection (mocki zależności zostają, licznik wywołań się zeruje). */
async function load() {
	vi.resetModules();
	vi.clearAllMocks();
	const connection = await import("./connection");
	const cryptoModule = await import("./crypto");
	const oauth = await import("./oauth");
	const videos = await import("./videos");
	const instance = await import("@/db/instance");
	return {
		youtubeConfig: connection.youtubeConfig,
		youtubeAccessToken: connection.youtubeAccessToken,
		deleteYoutubeVideoInBackground: connection.deleteYoutubeVideoInBackground,
		getYoutubeRefreshToken: vi.mocked(instance.getYoutubeRefreshToken),
		importEncryptionKey: vi.mocked(cryptoModule.importEncryptionKey),
		decryptRefreshToken: vi.mocked(cryptoModule.decryptRefreshToken),
		refreshAccessToken: vi.mocked(oauth.refreshAccessToken),
		deleteVideo: vi.mocked(videos.deleteVideo),
	};
}

function connectedChannel(mods: Awaited<ReturnType<typeof load>>, encrypted = "enc") {
	mods.getYoutubeRefreshToken.mockResolvedValue({
		encryptedRefreshToken: encrypted,
		channelId: "UC1",
	});
	mods.importEncryptionKey.mockResolvedValue("key" as unknown as CryptoKey);
	mods.decryptRefreshToken.mockResolvedValue("refresh-token");
	mods.refreshAccessToken.mockResolvedValue({ accessToken: "ya29", expiresIn: 3600 });
}

afterEach(() => {
	vi.useRealTimers();
});

describe("youtubeConfig", () => {
	it("maps env to the OAuth config — callback on APP_URL, state signed with SESSION_SECRET", async () => {
		const { youtubeConfig } = await load();

		expect(youtubeConfig(ENV)).toEqual({
			encryptionKey: "enc-key",
			config: {
				clientId: "client-123",
				clientSecret: "secret-456",
				redirectUri: "https://wspolniak.test/api/video/oauth/callback",
				stateSecret: "secret",
			},
		});
	});

	it("honours the YOUTUBE_REDIRECT_URI override", async () => {
		const { youtubeConfig } = await load();

		const cfg = youtubeConfig({
			...ENV,
			YOUTUBE_REDIRECT_URI: "http://localhost:3000/api/video/oauth/callback",
		});

		expect(cfg?.config.redirectUri).toBe("http://localhost:3000/api/video/oauth/callback");
	});

	it.each([
		"APP_URL",
		"YOUTUBE_CLIENT_ID",
		"YOUTUBE_CLIENT_SECRET",
		"YOUTUBE_TOKEN_ENCRYPTION_KEY",
	])("returns null (not configured) when %s is missing", async (missing) => {
		const { youtubeConfig } = await load();

		expect(youtubeConfig({ ...ENV, [missing]: undefined })).toBeNull();
	});
});

describe("youtubeAccessToken", () => {
	it("decrypts the stored refresh token and exchanges it for an access token", async () => {
		const mods = await load();
		connectedChannel(mods);

		await expect(mods.youtubeAccessToken(ENV)).resolves.toBe("ya29");

		expect(mods.decryptRefreshToken).toHaveBeenCalledExactlyOnceWith("enc", "key");
		expect(mods.refreshAccessToken).toHaveBeenCalledExactlyOnceWith(
			"refresh-token",
			expect.objectContaining({ clientId: "client-123" }),
		);
	});

	it("reuses the cached token within its validity — no second round-trip to Google", async () => {
		const mods = await load();
		connectedChannel(mods);

		await mods.youtubeAccessToken(ENV);
		await mods.youtubeAccessToken(ENV);

		expect(mods.refreshAccessToken).toHaveBeenCalledTimes(1);
		expect(mods.decryptRefreshToken).toHaveBeenCalledTimes(1);
	});

	it("refreshes again once the token is within 60 s of expiry", async () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date("2026-01-01T10:00:00Z"));
		const mods = await load();
		connectedChannel(mods);

		await mods.youtubeAccessToken(ENV);
		// expiresIn 3600 → ważny do 10:59:00 (margines 60 s).
		vi.setSystemTime(new Date("2026-01-01T10:58:59Z"));
		await mods.youtubeAccessToken(ENV);
		expect(mods.refreshAccessToken).toHaveBeenCalledTimes(1);

		vi.setSystemTime(new Date("2026-01-01T10:59:01Z"));
		await mods.youtubeAccessToken(ENV);
		expect(mods.refreshAccessToken).toHaveBeenCalledTimes(2);
	});

	it("refreshes for another channel even while the old token is still valid", async () => {
		const mods = await load();
		connectedChannel(mods);
		await mods.youtubeAccessToken(ENV);

		// Reconnect: nowy szyfrogram refresh tokenu w instance_config.
		connectedChannel(mods, "enc-after-reconnect");
		mods.decryptRefreshToken.mockResolvedValue("refresh-token-2");
		mods.refreshAccessToken.mockResolvedValue({ accessToken: "ya29-new", expiresIn: 3600 });

		await expect(mods.youtubeAccessToken(ENV)).resolves.toBe("ya29-new");
		expect(mods.refreshAccessToken).toHaveBeenLastCalledWith("refresh-token-2", expect.anything());
	});

	it("throws 503 before touching the database when YouTube is not configured", async () => {
		const mods = await load();

		await expect(
			mods.youtubeAccessToken({ ...ENV, YOUTUBE_CLIENT_ID: undefined }),
		).rejects.toMatchObject({
			name: "AppError",
			status: 503,
			message: "YouTube nie jest skonfigurowane",
		});
		expect(mods.getYoutubeRefreshToken).not.toHaveBeenCalled();
	});

	it("throws 503 when no channel is connected", async () => {
		const mods = await load();
		mods.getYoutubeRefreshToken.mockResolvedValue(null);

		await expect(mods.youtubeAccessToken(ENV)).rejects.toMatchObject({
			name: "AppError",
			status: 503,
			message: "Najpierw połącz kanał YouTube",
		});
		expect(mods.refreshAccessToken).not.toHaveBeenCalled();
	});
});

describe("deleteYoutubeVideoInBackground", () => {
	const videoId = "yt-1";

	function collector() {
		const scheduled: Promise<unknown>[] = [];
		return {
			scheduled,
			ctx: {
				waitUntil: (promise: Promise<unknown>) => {
					scheduled.push(promise);
				},
			},
		};
	}

	it("schedules the delete and removes the video with the instance access token", async () => {
		const mods = await load();
		connectedChannel(mods);
		mods.deleteVideo.mockResolvedValue(undefined);
		const { scheduled, ctx } = collector();

		mods.deleteYoutubeVideoInBackground(ctx, ENV, videoId);

		expect(scheduled).toHaveLength(1);
		await scheduled[0];
		expect(mods.deleteVideo).toHaveBeenCalledExactlyOnceWith(videoId, "ya29");
	});

	it("skips without touching YouTube when YouTube is not configured", async () => {
		const mods = await load();
		const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const { scheduled, ctx } = collector();

		mods.deleteYoutubeVideoInBackground(ctx, { SESSION_SECRET: "s" } as unknown as Env, videoId);

		expect(scheduled).toHaveLength(1);
		await scheduled[0];
		expect(mods.getYoutubeRefreshToken).not.toHaveBeenCalled();
		expect(mods.deleteVideo).not.toHaveBeenCalled();
		expect(consoleWarn).toHaveBeenCalled();
		consoleWarn.mockRestore();
	});

	it("only logs when the delete fails — the background task never rejects", async () => {
		const mods = await load();
		connectedChannel(mods);
		mods.deleteVideo.mockRejectedValue(new Error("YouTube: quota exceeded"));
		const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
		const { scheduled, ctx } = collector();

		mods.deleteYoutubeVideoInBackground(ctx, ENV, videoId);

		await expect(scheduled[0]).resolves.toBeUndefined();
		expect(consoleError).toHaveBeenCalled();
		consoleError.mockRestore();
	});
});
