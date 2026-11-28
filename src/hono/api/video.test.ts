// SPDX-License-Identifier: AGPL-3.0-or-later
import { Hono } from "hono";
import { AppError } from "@/core/errors";
import { mockSessionUser, SESSION_COOKIE } from "@/test/api-session";

vi.mock("@/db/identity/queries", () => ({
	resolveSessionUser: vi.fn(),
}));

// youtubeConfig zostaje prawdziwe (czyste mapowanie env) — mockujemy tylko rozmowy
// z Google i kryptografię tokenu.
vi.mock("@/core/youtube/oauth", () => ({
	buildAuthorizationUrl: vi.fn(),
	createState: vi.fn(),
	verifyState: vi.fn(),
	exchangeCodeForTokens: vi.fn(),
	fetchOwnChannel: vi.fn(),
	refreshAccessToken: vi.fn(),
}));
vi.mock("@/core/youtube/crypto", () => ({
	importEncryptionKey: vi.fn(),
	encryptRefreshToken: vi.fn(),
	decryptRefreshToken: vi.fn(),
}));

vi.mock("@/db/instance", () => ({
	getYoutubeConnection: vi.fn(),
	setYoutubeConnection: vi.fn(),
	clearYoutubeConnection: vi.fn(),
	getYoutubeRefreshToken: vi.fn(),
}));

import { encryptRefreshToken, importEncryptionKey } from "@/core/youtube/crypto";
import {
	buildAuthorizationUrl,
	createState,
	exchangeCodeForTokens,
	fetchOwnChannel,
	verifyState,
} from "@/core/youtube/oauth";
import { clearYoutubeConnection, getYoutubeConnection, setYoutubeConnection } from "@/db/instance";
import videoEndpoint from "./video";

const mockCreateState = vi.mocked(createState);
const mockBuildAuthUrl = vi.mocked(buildAuthorizationUrl);
const mockVerifyState = vi.mocked(verifyState);
const mockExchange = vi.mocked(exchangeCodeForTokens);
const mockFetchChannel = vi.mocked(fetchOwnChannel);
const mockImportKey = vi.mocked(importEncryptionKey);
const mockEncrypt = vi.mocked(encryptRefreshToken);
const mockGetConnection = vi.mocked(getYoutubeConnection);
const mockSet = vi.mocked(setYoutubeConnection);
const mockClear = vi.mocked(clearYoutubeConnection);

const ENV = {
	SESSION_SECRET: "secret",
	APP_URL: "https://wspolniak.test",
	YOUTUBE_CLIENT_ID: "client-123",
	YOUTUBE_CLIENT_SECRET: "secret-456",
	YOUTUBE_TOKEN_ENCRYPTION_KEY: "enc-key",
} as unknown as Env;

const NO_YOUTUBE_ENV = {
	SESSION_SECRET: "secret",
	APP_URL: "https://wspolniak.test",
} as unknown as Env;

function request(path: string, init: RequestInit = {}, env: Env = ENV) {
	const api = new Hono<{ Bindings: Env }>().basePath("/api").route("/video", videoEndpoint);
	return api.request(path, { headers: { Cookie: SESSION_COOKIE }, ...init }, env);
}

function adminSession() {
	mockSessionUser({ userId: "u1", name: "Tomek", role: "admin" });
}

function memberSession() {
	mockSessionUser({ userId: "u2", name: "Kasia", role: "member" });
}

beforeEach(() => {
	vi.clearAllMocks();
	adminSession();
});

describe("GET /api/video/connection", () => {
	it("returns the connection status", async () => {
		mockGetConnection.mockResolvedValue({
			connected: true,
			channelId: "UC1",
			channelTitle: "Wspólniak Wideo",
			connectedAt: new Date(),
			connectedBy: "u1",
		});

		const res = await request("/api/video/connection");

		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: { connected: boolean; channelTitle: string } };
		expect(body.data.connected).toBe(true);
		expect(body.data.channelTitle).toBe("Wspólniak Wideo");
	});

	it("returns 403 for a non-admin member", async () => {
		memberSession();

		const res = await request("/api/video/connection");

		expect(res.status).toBe(403);
		expect(mockGetConnection).not.toHaveBeenCalled();
	});

	it("returns 401 without a session", async () => {
		mockSessionUser(null);

		const res = await request("/api/video/connection");

		expect(res.status).toBe(401);
	});
});

describe("DELETE /api/video/connection", () => {
	it("clears the connection and returns ok", async () => {
		mockClear.mockResolvedValue(undefined);

		const res = await request("/api/video/connection", { method: "DELETE" });

		expect(res.status).toBe(200);
		expect(mockClear).toHaveBeenCalledOnce();
		const body = (await res.json()) as { data: { ok: boolean } };
		expect(body.data.ok).toBe(true);
	});

	it("returns 403 for a non-admin member", async () => {
		memberSession();

		const res = await request("/api/video/connection", { method: "DELETE" });

		expect(res.status).toBe(403);
		expect(mockClear).not.toHaveBeenCalled();
	});
});

describe("GET /api/video/oauth/start", () => {
	it("redirects to the Google consent URL with a signed state", async () => {
		mockCreateState.mockResolvedValue("signed-state");
		mockBuildAuthUrl.mockReturnValue(
			"https://accounts.google.com/o/oauth2/v2/auth?state=signed-state",
		);

		const res = await request("/api/video/oauth/start");

		expect(res.status).toBe(302);
		expect(res.headers.get("location")).toContain("https://accounts.google.com");
		// state is bound to the admin who started the flow
		expect(mockCreateState).toHaveBeenCalledWith(
			"u1",
			expect.objectContaining({ clientId: "client-123" }),
		);
		expect(mockBuildAuthUrl).toHaveBeenCalledWith(
			"signed-state",
			expect.objectContaining({ clientId: "client-123" }),
		);
	});

	it("returns 503 when YouTube env is not configured", async () => {
		const res = await request("/api/video/oauth/start", {}, NO_YOUTUBE_ENV);

		expect(res.status).toBe(503);
		expect(await res.json()).toEqual({ error: "YouTube nie jest skonfigurowane" });
		expect(mockCreateState).not.toHaveBeenCalled();
	});

	it("uses the YOUTUBE_REDIRECT_URI override when set", async () => {
		mockCreateState.mockResolvedValue("s");
		mockBuildAuthUrl.mockReturnValue("https://accounts.google.com/o/oauth2/v2/auth");
		const envWithRedirect = {
			...ENV,
			YOUTUBE_REDIRECT_URI: "http://localhost:3000/api/video/oauth/callback",
		} as unknown as Env;

		await request("/api/video/oauth/start", {}, envWithRedirect);

		expect(mockBuildAuthUrl).toHaveBeenCalledWith(
			"s",
			expect.objectContaining({
				redirectUri: "http://localhost:3000/api/video/oauth/callback",
			}),
		);
	});

	it("returns 403 for a non-admin member", async () => {
		memberSession();

		const res = await request("/api/video/oauth/start");

		expect(res.status).toBe(403);
	});
});

describe("GET /api/video/oauth/callback", () => {
	it("exchanges, encrypts, stores the connection and redirects to the admin panel", async () => {
		mockVerifyState.mockResolvedValue({ adminUserId: "u1" });
		mockExchange.mockResolvedValue({
			accessToken: "ya29.access",
			refreshToken: "1//refresh",
			expiresIn: 3600,
		});
		mockFetchChannel.mockResolvedValue({ id: "UC1", title: "Wspólniak Wideo" });
		mockImportKey.mockResolvedValue("crypto-key" as unknown as CryptoKey);
		mockEncrypt.mockResolvedValue("enc-blob");
		mockSet.mockResolvedValue(undefined);

		const res = await request("/api/video/oauth/callback?code=the-code&state=the-state");

		expect(res.status).toBe(302);
		expect(res.headers.get("location")).toContain("/app/admin");
		expect(res.headers.get("location")).toContain("youtube=connected");

		expect(mockExchange).toHaveBeenCalledWith("the-code", expect.any(Object));
		expect(mockFetchChannel).toHaveBeenCalledWith("ya29.access");
		expect(mockEncrypt).toHaveBeenCalledWith("1//refresh", "crypto-key");
		expect(mockSet).toHaveBeenCalledWith({
			channelId: "UC1",
			channelTitle: "Wspólniak Wideo",
			encryptedRefreshToken: "enc-blob",
			connectedBy: "u1",
		});
	});

	it("redirects back to the admin panel with the reason when the code exchange fails", async () => {
		mockVerifyState.mockResolvedValue({ adminUserId: "u1" });
		mockExchange.mockRejectedValue(new AppError("Invalid grant", 400));

		const res = await request("/api/video/oauth/callback?code=bad&state=the-state");

		expect(res.status).toBe(302);
		const location = res.headers.get("location") ?? "";
		expect(location).toContain("/app/admin?youtube=error&reason=");
		expect(decodeURIComponent(location.split("reason=")[1] ?? "")).toBe("Invalid grant [400]");
		expect(mockSet).not.toHaveBeenCalled();
	});

	it("returns 400 when the state is invalid (CSRF)", async () => {
		mockVerifyState.mockResolvedValue(null);

		const res = await request("/api/video/oauth/callback?code=c&state=bad");

		expect(res.status).toBe(400);
		expect(await res.json()).toEqual({ error: "Nieprawidłowy stan (CSRF)" });
		expect(mockExchange).not.toHaveBeenCalled();
		expect(mockSet).not.toHaveBeenCalled();
	});

	it("returns 400 when the code is missing", async () => {
		const res = await request("/api/video/oauth/callback?state=s");

		expect(res.status).toBe(400);
		expect(await res.json()).toEqual({ error: "Brak kodu autoryzacji" });
		expect(mockExchange).not.toHaveBeenCalled();
	});

	it("returns 403 for a non-admin member", async () => {
		memberSession();

		const res = await request("/api/video/oauth/callback?code=c&state=s");

		expect(res.status).toBe(403);
		expect(mockExchange).not.toHaveBeenCalled();
	});
});
