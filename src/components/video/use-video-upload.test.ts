// SPDX-License-Identifier: AGPL-3.0-or-later
import {
	runVideoUpload,
	type Sliceable,
	VideoUploadHttpError,
	type VideoUploadProgress,
} from "./use-video-upload";

function jsonResponse(status: number, body: unknown): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json" },
	});
}

function mockFile(size: number, type = "video/mp4"): Sliceable {
	return {
		size,
		type,
		slice: (start, end) => `bytes-${start}-${end}` as unknown as Blob,
	};
}

/** Stub globalnego fetch (granica sieci): session → chunki → confirm; nagrywa wywołania. */
function stubVideoApi() {
	const fetchMock = vi.fn(async (url: string, init: RequestInit): Promise<Response> => {
		if (url === "/api/video/upload-session") {
			return jsonResponse(201, { data: { sessionUrl: "https://session/abc" } });
		}
		if (url === "/api/video/upload-chunk") {
			const headers = init.headers as Record<string, string>;
			const m = /bytes \d+-(\d+)\/(\d+)/.exec(headers["content-range"] ?? "");
			const end = Number(m?.[1]);
			const total = Number(m?.[2]);
			if (end === total - 1) {
				return jsonResponse(200, {
					data: { complete: true, video: { id: "yt-1", thumbnailUrl: "https://t/h.jpg" } },
				});
			}
			return jsonResponse(200, { data: { complete: false } });
		}
		if (url === "/api/video/confirm") {
			// Passthrough (#194): endpoint zwraca dane i NIC nie zapisuje.
			return jsonResponse(200, {
				data: { youtubeVideoId: "yt-1", thumbnailUrl: "https://t/h.jpg" },
			});
		}
		return jsonResponse(404, { error: "not found" });
	});
	vi.stubGlobal("fetch", fetchMock);
	return fetchMock;
}

const MiB = 1024 * 1024;
const CHUNK_BYTES = 16 * MiB;

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("runVideoUpload", () => {
	it("runs session → chunks → confirm (passthrough), reports per-chunk progress, returns the video", async () => {
		const fetchMock = stubVideoApi();
		const progress: VideoUploadProgress[] = [];
		const size = 40 * MiB;

		const result = await runVideoUpload(
			{ file: mockFile(size, "video/mp4"), title: "Wakacje", description: "Opis" },
			(p) => progress.push(p),
		);

		expect(result).toEqual({
			youtubeVideoId: "yt-1",
			thumbnailUrl: "https://t/h.jpg",
		});
		// 40 MiB w chunkach po 16 MiB → 3 chunki → 3 aktualizacje postępu (skumulowane bajty).
		expect(progress).toHaveLength(3);
		expect(progress[0]).toEqual({ uploadedBytes: CHUNK_BYTES, totalBytes: size });
		expect(progress[2]).toEqual({ uploadedBytes: size, totalBytes: size });
		expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
			"/api/video/upload-session",
			"/api/video/upload-chunk",
			"/api/video/upload-chunk",
			"/api/video/upload-chunk",
			"/api/video/confirm",
		]);
		// confirm dostaje youtubeVideoId + thumbnailUrl z ostatniego chunka (bez title/description).
		const confirmCall = fetchMock.mock.calls.find(([url]) => url === "/api/video/confirm");
		expect(JSON.parse(String(confirmCall?.[1].body))).toEqual({
			youtubeVideoId: "yt-1",
			thumbnailUrl: "https://t/h.jpg",
		});
	});

	it("sends the session URL + Content-Range per chunk", async () => {
		const fetchMock = stubVideoApi();
		await runVideoUpload({ file: mockFile(100), title: "T", description: null }, () => {});
		const chunkCall = fetchMock.mock.calls.find(([url]) => url === "/api/video/upload-chunk");
		const headers = chunkCall?.[1].headers as Record<string, string>;
		expect(headers["content-range"]).toBe("bytes 0-99/100");
		expect(headers["x-upload-session"]).toBe("https://session/abc");
	});

	it("throws when the daily limit is hit (upload-session 429)", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue(jsonResponse(429, { error: "Osiągnięto dzienny limit wideo (3)" })),
		);

		const error = await runVideoUpload(
			{ file: mockFile(10), title: "T", description: null },
			() => {},
		).catch((e: unknown) => e);

		// Komunikat serwera przechodzi 1:1, a status pozwala rozpoznać 503 (brak połączenia).
		expect(error).toBeInstanceOf(VideoUploadHttpError);
		expect(error).toMatchObject({ status: 429, message: "Osiągnięto dzienny limit wideo (3)" });
	});

	it("awaria sieci propaguje bez tłumaczenia na VideoUploadHttpError", async () => {
		vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Load failed")));

		await expect(
			runVideoUpload({ file: mockFile(10), title: "T", description: null }, () => {}),
		).rejects.toThrow("Load failed");
	});
});
