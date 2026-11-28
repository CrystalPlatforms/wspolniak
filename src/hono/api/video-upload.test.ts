// SPDX-License-Identifier: AGPL-3.0-or-later
import type { ExecutionContext } from "hono";
import { Hono } from "hono";
import { AppError } from "@/core/errors";
import { decryptRefreshToken, importEncryptionKey } from "@/core/youtube/crypto";
import { refreshAccessToken } from "@/core/youtube/oauth";
import { forwardChunk, startResumableUpload } from "@/core/youtube/upload";
import { deleteVideo as deleteYoutubeVideo } from "@/core/youtube/videos";
import { getYoutubeRefreshToken } from "@/db/instance";
import { countTodayUTC, DAILY_VIDEO_LIMIT, logUploadEvent } from "@/db/video-uploads";
import { mockSessionUser, SESSION_COOKIE } from "@/test/api-session";
import videoEndpoint from "./video";

vi.mock("@/db/identity/queries", () => ({
	resolveSessionUser: vi.fn(),
}));

vi.mock("@/db/instance", () => ({
	getYoutubeRefreshToken: vi.fn(),
}));

// Prawdziwy connection.ts (token + cache) — mockujemy tylko jego granice: bazę,
// kryptografię, Google (refresh, upload, delete).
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
vi.mock("@/core/youtube/upload", () => ({
	startResumableUpload: vi.fn(),
	forwardChunk: vi.fn(),
}));
vi.mock("@/core/youtube/videos", () => ({
	deleteVideo: vi.fn(),
}));

// Schematy i limity zostają prawdziwe — mockujemy tylko dostęp do bazy.
vi.mock("@/db/video-uploads", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/db/video-uploads")>();
	return { ...actual, countTodayUTC: vi.fn(), logUploadEvent: vi.fn() };
});

const mockDecrypt = vi.mocked(decryptRefreshToken);
const mockImportKey = vi.mocked(importEncryptionKey);
const mockRefresh = vi.mocked(refreshAccessToken);
const mockStartUpload = vi.mocked(startResumableUpload);
const mockForwardChunk = vi.mocked(forwardChunk);
const mockGetToken = vi.mocked(getYoutubeRefreshToken);
const mockCountToday = vi.mocked(countTodayUTC);
const mockLogUploadEvent = vi.mocked(logUploadEvent);
const mockDeleteYoutube = vi.mocked(deleteYoutubeVideo);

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

function request(path: string, init: RequestInit = {}, env: Env = ENV, ctx?: ExecutionContext) {
	const api = new Hono<{ Bindings: Env }>().basePath("/api").route("/video", videoEndpoint);
	return api.request(path, { headers: { Cookie: SESSION_COOKIE }, ...init }, env, ctx);
}

const jsonInit = (method: string, body: string): RequestInit => ({
	method,
	headers: { "Content-Type": "application/json" },
	body,
});

function uploadSessionBody(overrides: Record<string, unknown> = {}) {
	return JSON.stringify({
		title: "Wakacje",
		description: "Opis",
		size: 1000,
		mime: "video/mp4",
		...overrides,
	});
}

function chunkHeaders(range: string, session = "https://session.url/abc") {
	return { "content-range": range, "x-upload-session": session };
}

function chunkRequest(range: string, session?: string) {
	return {
		method: "PUT",
		headers: chunkHeaders(range, session),
		body: new Uint8Array(100),
	};
}

function memberSession() {
	mockSessionUser({ userId: "u2", name: "Kasia", role: "member" });
}

/**
 * Połączony kanał: refresh token `encrypted` w bazie rozszyfrowuje się do refresh-token,
 * a Google wydaje "ya29". Cache access tokenu jest kluczowany szyfrogramem — test, który
 * liczy odświeżenia, podaje własną wartość, żeby nie dziedziczyć tokenu z innych testów.
 */
function connectedYoutube(encrypted = "enc") {
	mockGetToken.mockResolvedValue({ encryptedRefreshToken: encrypted, channelId: "UC1" });
	mockImportKey.mockResolvedValue("key" as unknown as CryptoKey);
	mockDecrypt.mockResolvedValue("refresh-token");
	mockRefresh.mockResolvedValue({ accessToken: "ya29", expiresIn: 3600 });
}

beforeEach(() => {
	vi.clearAllMocks();
	memberSession();
});

describe("POST /api/video/upload-session", () => {
	beforeEach(() => {
		mockCountToday.mockResolvedValue(0);
		connectedYoutube();
		mockStartUpload.mockResolvedValue({ sessionUrl: "https://session.url/abc" });
	});

	it("starts a resumable session for an authenticated member", async () => {
		const res = await request("/api/video/upload-session", jsonInit("POST", uploadSessionBody()));

		expect(res.status).toBe(201);
		const body = (await res.json()) as { data: { sessionUrl: string } };
		expect(body.data.sessionUrl).toBe("https://session.url/abc");
		expect(mockStartUpload).toHaveBeenCalledWith(
			"ya29",
			expect.objectContaining({ title: "Wakacje", size: 1000 }),
		);
	});

	it("rejects at the daily limit BEFORE any YouTube call", async () => {
		mockCountToday.mockResolvedValue(DAILY_VIDEO_LIMIT);

		const res = await request("/api/video/upload-session", jsonInit("POST", uploadSessionBody()));

		expect(res.status).toBe(429);
		expect(await res.json()).toEqual({
			error: `Osiągnięto dzienny limit wideo (${DAILY_VIDEO_LIMIT})`,
		});
		// żadnego calla do YouTube (limit sprawdzany wcześniej)
		expect(mockStartUpload).not.toHaveBeenCalled();
		expect(mockRefresh).not.toHaveBeenCalled();
		expect(mockGetToken).not.toHaveBeenCalled();
	});

	it("returns 503 when YouTube is not connected (no refresh token)", async () => {
		mockGetToken.mockResolvedValue(null);

		const res = await request("/api/video/upload-session", jsonInit("POST", uploadSessionBody()));

		expect(res.status).toBe(503);
		expect(await res.json()).toEqual({ error: "Najpierw połącz kanał YouTube" });
		expect(mockStartUpload).not.toHaveBeenCalled();
	});

	it("returns 503 when YouTube is not configured", async () => {
		const res = await request(
			"/api/video/upload-session",
			jsonInit("POST", uploadSessionBody()),
			NO_YOUTUBE_ENV,
		);

		expect(res.status).toBe(503);
		expect(await res.json()).toEqual({ error: "YouTube nie jest skonfigurowane" });
		expect(mockGetToken).not.toHaveBeenCalled();
	});

	it("returns 400 'Validation failed' when the body is missing the title", async () => {
		const res = await request(
			"/api/video/upload-session",
			jsonInit("POST", uploadSessionBody({ title: undefined })),
		);

		expect(res.status).toBe(400);
		const body = (await res.json()) as { error: string };
		expect(body.error).toBe("Validation failed");
		expect(mockCountToday).not.toHaveBeenCalled();
	});

	it("returns 413 with the limit in the message when the file exceeds the max size", async () => {
		const res = await request(
			"/api/video/upload-session",
			jsonInit("POST", uploadSessionBody({ size: 3 * 1024 * 1024 * 1024 })),
		);

		expect(res.status).toBe(413);
		expect(await res.json()).toEqual({ error: "Plik jest za duży (max 2 GB)" });
		expect(mockStartUpload).not.toHaveBeenCalled();
	});

	it("returns 401 without a session", async () => {
		mockSessionUser(null);

		const res = await request("/api/video/upload-session", jsonInit("POST", uploadSessionBody()));

		expect(res.status).toBe(401);
	});
});

describe("PUT /api/video/upload-chunk", () => {
	beforeEach(() => {
		connectedYoutube();
	});

	it("forwards a chunk and returns {complete:false} on 308", async () => {
		mockForwardChunk.mockResolvedValue({ complete: false });

		const res = await request("/api/video/upload-chunk", chunkRequest("bytes 0-99/100"));

		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: { complete: boolean } };
		expect(body.data.complete).toBe(false);
		expect(mockForwardChunk).toHaveBeenCalledWith(
			"ya29",
			"https://session.url/abc",
			{ start: 0, end: 99, total: 100 },
			expect.anything(),
		);
	});

	it("returns the video when the final chunk completes the upload", async () => {
		mockForwardChunk.mockResolvedValue({
			complete: true,
			video: { id: "yt-1", thumbnailUrl: "https://t/h.jpg" },
		});

		const res = await request("/api/video/upload-chunk", chunkRequest("bytes 0-99/100"));

		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({
			data: { complete: true, video: { id: "yt-1", thumbnailUrl: "https://t/h.jpg" } },
		});
	});

	it("returns 400 when Content-Range is missing", async () => {
		const res = await request("/api/video/upload-chunk", {
			method: "PUT",
			headers: { "x-upload-session": "https://session.url/abc" },
			body: new Uint8Array(10),
		});

		expect(res.status).toBe(400);
		expect(await res.json()).toEqual({ error: "Brak lub wadliwy nagłówek Content-Range" });
		expect(mockForwardChunk).not.toHaveBeenCalled();
	});

	it("returns 400 when the session header is missing", async () => {
		const res = await request("/api/video/upload-chunk", {
			method: "PUT",
			headers: { "content-range": "bytes 0-99/100" },
			body: new Uint8Array(10),
		});

		expect(res.status).toBe(400);
		expect(await res.json()).toEqual({ error: "Brak nagłówka sesji uploadu" });
	});

	it("maps a YouTube 403 to a typed error response (no raw leak)", async () => {
		mockForwardChunk.mockRejectedValue(
			new AppError("YouTube: błąd podczas przesyłania fragmentu wideo", 403),
		);

		const res = await request("/api/video/upload-chunk", chunkRequest("bytes 0-99/100"));

		expect(res.status).toBe(403);
		expect(await res.json()).toEqual({
			error: "YouTube: błąd podczas przesyłania fragmentu wideo",
		});
	});

	it("returns 401 without a session", async () => {
		mockSessionUser(null);

		const res = await request("/api/video/upload-chunk", chunkRequest("bytes 0-99/100"));

		expect(res.status).toBe(401);
	});
});

// Upload = osobne requesty (sesja + jeden na chunk); access token odświeżany raz na cały
// plik zamiast przy każdym requeście.
describe("upload flow — access token cache", () => {
	it("refreshes the token once for the session start and all three chunks", async () => {
		connectedYoutube("enc-three-chunks");
		mockCountToday.mockResolvedValue(0);
		mockStartUpload.mockResolvedValue({ sessionUrl: "https://session.url/abc" });
		mockForwardChunk.mockResolvedValue({ complete: false });

		const session = await request(
			"/api/video/upload-session",
			jsonInit("POST", uploadSessionBody()),
		);
		expect(session.status).toBe(201);
		for (const range of ["bytes 0-99/300", "bytes 100-199/300", "bytes 200-299/300"]) {
			const res = await request("/api/video/upload-chunk", chunkRequest(range));
			expect(res.status).toBe(200);
		}

		expect(mockRefresh).toHaveBeenCalledTimes(1);
		expect(mockStartUpload).toHaveBeenCalledWith("ya29", expect.anything());
		expect(mockForwardChunk).toHaveBeenNthCalledWith(
			1,
			"ya29",
			"https://session.url/abc",
			{ start: 0, end: 99, total: 300 },
			expect.anything(),
		);
		expect(mockForwardChunk).toHaveBeenNthCalledWith(
			3,
			"ya29",
			"https://session.url/abc",
			{ start: 200, end: 299, total: 300 },
			expect.anything(),
		);
	});
});

describe("POST /api/video/confirm — passthrough (Video v2 #194)", () => {
	function confirmBody(overrides: Record<string, unknown> = {}) {
		return JSON.stringify({
			youtubeVideoId: "yt-abc",
			thumbnailUrl: "https://i.ytimg.com/h.jpg",
			...overrides,
		});
	}

	beforeEach(() => {
		mockLogUploadEvent.mockResolvedValue(undefined);
	});

	it("persists nothing and returns id + thumbnail for the client to embed", async () => {
		const res = await request("/api/video/confirm", jsonInit("POST", confirmBody()));

		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({
			data: { youtubeVideoId: "yt-abc", thumbnailUrl: "https://i.ytimg.com/h.jpg" },
		});
		// JEDYNY efekt uboczny: wpis do dziennego logu uploadów (limit DAILY_VIDEO_LIMIT/dzień).
		expect(mockLogUploadEvent).toHaveBeenCalledExactlyOnceWith("u2");
	});

	it("returns 401 without a session", async () => {
		mockSessionUser(null);

		const res = await request("/api/video/confirm", jsonInit("POST", confirmBody()));

		expect(res.status).toBe(401);
		expect(mockLogUploadEvent).not.toHaveBeenCalled();
	});

	it.each([
		["thumbnailUrl is invalid", { thumbnailUrl: "not-a-url" }],
		["youtubeVideoId is missing", { youtubeVideoId: "" }],
	])("returns 400 'Validation failed' when %s", async (_label, overrides) => {
		const res = await request("/api/video/confirm", jsonInit("POST", confirmBody(overrides)));

		expect(res.status).toBe(400);
		const body = (await res.json()) as { error: string };
		expect(body.error).toBe("Validation failed");
		expect(mockLogUploadEvent).not.toHaveBeenCalled();
	});
});

// F3 #197: POST /api/video/yt-delete — JEDNA zdolność usuwania z YouTube,
// fire-and-forget: 202 natychmiast, błąd YouTube tylko w logu (nigdy w odpowiedzi).
describe("POST /api/video/yt-delete", () => {
	const waitUntilCalls: Promise<unknown>[] = [];
	const executionCtx = {
		waitUntil: (promise: Promise<unknown>) => {
			waitUntilCalls.push(promise);
		},
		passThroughOnException: () => {},
	} as unknown as ExecutionContext;

	beforeEach(() => {
		waitUntilCalls.length = 0;
		connectedYoutube();
		mockDeleteYoutube.mockResolvedValue(undefined);
	});

	it("returns 202 immediately and deletes on YouTube in the background, exactly once", async () => {
		const res = await request(
			"/api/video/yt-delete",
			jsonInit("POST", JSON.stringify({ youtubeVideoId: "yt-1" })),
			ENV,
			executionCtx,
		);

		expect(res.status).toBe(202);
		expect(waitUntilCalls).toHaveLength(1);
		await waitUntilCalls[0];
		expect(mockDeleteYoutube).toHaveBeenCalledExactlyOnceWith("yt-1", "ya29");
	});

	it("still returns 202 and only logs when the YouTube delete fails (#197)", async () => {
		mockDeleteYoutube.mockRejectedValue(new Error("YouTube: quota exceeded"));
		const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

		const res = await request(
			"/api/video/yt-delete",
			jsonInit("POST", JSON.stringify({ youtubeVideoId: "yt-2" })),
			ENV,
			executionCtx,
		);

		expect(res.status).toBe(202);
		await waitUntilCalls[0];
		expect(consoleError).toHaveBeenCalled();
		consoleError.mockRestore();
	});

	it("returns 400 'Validation failed' when youtubeVideoId is missing", async () => {
		const res = await request(
			"/api/video/yt-delete",
			jsonInit("POST", JSON.stringify({ youtubeVideoId: "" })),
			ENV,
			executionCtx,
		);

		expect(res.status).toBe(400);
		const body = (await res.json()) as { error: string };
		expect(body.error).toBe("Validation failed");
		expect(waitUntilCalls).toHaveLength(0);
	});
});
