// SPDX-License-Identifier: AGPL-3.0-or-later
import { AppError } from "@/core/errors";
import { type ChunkRange, forwardChunk, startResumableUpload } from "./upload";

describe("startResumableUpload", () => {
	it("starts a resumable session and returns the Location URL", async () => {
		const sessionUrl = "https://upload.googleapis.com/upload/youtube/v3/.../session-abc";
		const fetchFn = vi
			.fn()
			.mockResolvedValue(new Response(null, { status: 201, headers: { location: sessionUrl } }));

		const result = await startResumableUpload(
			"ya29.access",
			{ title: "Wakacje", description: "Opis", size: 1000, mime: "video/mp4" },
			fetchFn,
		);

		expect(result.sessionUrl).toBe(sessionUrl);
		const [url, init] = fetchFn.mock.calls[0];
		expect(url).toContain("uploadType=resumable");
		expect(url).toContain("part=snippet,status");
		const headers = (init as RequestInit).headers as Record<string, string>;
		expect(headers.authorization).toBe("Bearer ya29.access");
		expect(headers["x-upload-content-length"]).toBe("1000");
		expect(headers["x-upload-content-type"]).toBe("video/mp4");
		const body = JSON.parse((init as RequestInit).body as string);
		// kluczowe dla AC: wideo musi być unlisted
		expect(body.status.privacyStatus).toBe("unlisted");
		expect(body.snippet.title).toBe("Wakacje");
		expect(body.snippet.description).toBe("Opis");
	});

	it("throws AppError when the Location header is missing", async () => {
		const fetchFn = vi.fn().mockResolvedValue(new Response(null, { status: 201 }));

		await expect(
			startResumableUpload(
				"ya29.access",
				{ title: "T", description: null, size: 10, mime: "video/mp4" },
				fetchFn,
			),
		).rejects.toThrow(AppError);
	});

	it("maps a 401 to a typed AppError without leaking the raw response body", async () => {
		const fetchFn = vi
			.fn()
			.mockResolvedValue(new Response(JSON.stringify({ hint: "SECRET-LEAK" }), { status: 401 }));

		let thrown: unknown;
		try {
			await startResumableUpload(
				"ya29.access",
				{ title: "T", description: null, size: 10, mime: "video/mp4" },
				fetchFn,
			);
		} catch (e) {
			thrown = e;
		}

		expect(thrown).toBeInstanceOf(AppError);
		expect((thrown as AppError).status).toBe(401);
		// AC: błędy YouTube nigdy nie mogą wyciec jako surowe
		expect((thrown as AppError).message).not.toContain("SECRET-LEAK");
	});
});

const RANGE: ChunkRange = { start: 0, end: 99, total: 100 };
const CHUNK = new Uint8Array(100);

/** Odpowiedź YouTube kończąca upload: id wideo + miniatury (jakość → URL). */
function completedUpload(thumbnailUrls: Record<string, string>): Response {
	const thumbnails = Object.fromEntries(
		Object.entries(thumbnailUrls).map(([quality, url]) => [quality, { url }]),
	);
	return new Response(JSON.stringify({ id: "yt-vid-1", snippet: { thumbnails } }), {
		status: 201,
	});
}

describe("forwardChunk", () => {
	it("returns {complete:false} on a 308 Resume Incomplete", async () => {
		const fetchFn = vi.fn().mockResolvedValue(new Response(null, { status: 308 }));

		const result = await forwardChunk("ya29", "https://session", RANGE, CHUNK, fetchFn);

		expect(result).toEqual({ complete: false });
	});

	it("returns the video id + thumbnail on a 201 completion", async () => {
		const fetchFn = vi.fn().mockResolvedValue(completedUpload({ high: "https://thumb/h.jpg" }));

		const result = await forwardChunk("ya29", "https://session", RANGE, CHUNK, fetchFn);

		expect(result).toEqual({
			complete: true,
			video: { id: "yt-vid-1", thumbnailUrl: "https://thumb/h.jpg" },
		});
		const init = fetchFn.mock.calls[0][1] as RequestInit;
		expect(init.method).toBe("PUT");
		expect((init.headers as Record<string, string>)["content-range"]).toBe("bytes 0-99/100");
		expect((init.headers as Record<string, string>).authorization).toBe("Bearer ya29");
	});

	it("picks the best thumbnail YouTube returned (maxres > standard > high > medium > default)", async () => {
		const cases: Array<[Record<string, string>, string]> = [
			[{ default: "d", medium: "m", high: "h" }, "h"],
			[{ default: "d", high: "h", maxres: "x" }, "x"],
			[{ default: "d", standard: "s", high: "h" }, "s"],
			[{ default: "d" }, "d"],
		];

		for (const [thumbnails, expected] of cases) {
			const fetchFn = vi.fn().mockResolvedValue(completedUpload(thumbnails));
			const result = await forwardChunk("ya29", "https://session", RANGE, CHUNK, fetchFn);
			expect(result.video?.thumbnailUrl).toBe(expected);
		}
	});

	it("falls back to an empty thumbnail URL when YouTube returns none", async () => {
		const fetchFn = vi.fn().mockResolvedValue(completedUpload({}));

		const result = await forwardChunk("ya29", "https://session", RANGE, CHUNK, fetchFn);

		expect(result.video).toEqual({ id: "yt-vid-1", thumbnailUrl: "" });
	});

	it("maps a 403 to a typed AppError without leaking the raw body", async () => {
		const fetchFn = vi
			.fn()
			.mockResolvedValue(new Response(JSON.stringify({ hint: "SECRET-LEAK" }), { status: 403 }));

		let thrown: unknown;
		try {
			await forwardChunk("ya29", "https://session", RANGE, CHUNK, fetchFn);
		} catch (e) {
			thrown = e;
		}

		expect(thrown).toBeInstanceOf(AppError);
		expect((thrown as AppError).status).toBe(403);
		expect((thrown as AppError).message).not.toContain("SECRET-LEAK");
	});
});
