// SPDX-License-Identifier: AGPL-3.0-or-later
import { planChunks } from "./plan-chunks";

/** Rozmiar chunka uploadu — 16 MiB (dobry margines pod limit 100 MB Workera). */
const VIDEO_CHUNK_SIZE_BYTES = 16 * 1024 * 1024;

/**
 * Cokolwiek z `size`, `type` i `slice(start,end)` — `File` / `Blob` to spełnia.
 * Interfejs (nie `File`) po to, by deep module był testowalny bez DOM.
 */
export interface Sliceable {
	size: number;
	type: string;
	slice(start: number, end: number): Blob;
}

export interface VideoUploadInput {
	file: Sliceable;
	title: string;
	description: string | null;
}

export interface VideoUploadDeps {
	/** Jedyna granica sieci — mockowana w testach, w aplikacji realny `fetch`. */
	fetchFn: typeof fetch;
}

export interface VideoUploadProgress {
	uploadedBytes: number;
	totalBytes: number;
}

/** Wideo po uploadzie — dane z YouTube do osadzenia w poście (#194). */
export interface UploadedVideo {
	youtubeVideoId: string;
	thumbnailUrl: string;
}

/** Błąd HTTP z pipeline'u uploadu — `status` pozwala rozpoznać 503 (brak połączenia). */
export class VideoUploadHttpError extends Error {
	constructor(
		message: string,
		readonly status: number,
	) {
		super(message);
		this.name = "VideoUploadHttpError";
	}
}

async function errorMessage(res: Response): Promise<string> {
	try {
		const body = (await res.json()) as { error?: string };
		if (body.error) return body.error;
	} catch {
		/* odpowiedź nie jest JSON-em */
	}
	return `Błąd uploadu (${res.status})`;
}

/**
 * Pełny lifecycle uploadu wideo (deep module, testowalny bez Reacta):
 * 1. `POST /upload-session` — limit dzienny + start sesji resumable.
 * 2. `PUT /upload-chunk` per chunk (Worker proxy → YouTube), `onProgress` po każdym.
 * 3. `POST /confirm` — passthrough (#194): NIC nie zapisuje, zwraca id + miniaturę,
 *    które klient osadza w payloadzie posta.
 *
 * Błąd na którymś kroku → rzucany jako `VideoUploadHttpError` (inne błędy propagują).
 */
export async function runVideoUpload(
	input: VideoUploadInput,
	onProgress: (p: VideoUploadProgress) => void,
	deps: VideoUploadDeps,
): Promise<UploadedVideo> {
	const { fetchFn } = deps;
	const plan = planChunks(input.file.size, VIDEO_CHUNK_SIZE_BYTES);

	const sessionRes = await fetchFn("/api/video/upload-session", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			title: input.title,
			description: input.description,
			size: input.file.size,
			mime: input.file.type || "video/mp4",
		}),
	});
	if (!sessionRes.ok) {
		throw new VideoUploadHttpError(await errorMessage(sessionRes), sessionRes.status);
	}
	const { data: session } = (await sessionRes.json()) as { data: { sessionUrl: string } };

	let youtubeVideoId = "";
	let thumbnailUrl = "";
	let uploadedBytes = 0;

	for (const chunk of plan) {
		const chunkRes = await fetchFn("/api/video/upload-chunk", {
			method: "PUT",
			headers: {
				"content-range": `bytes ${chunk.start}-${chunk.end}/${chunk.total}`,
				"x-upload-session": session.sessionUrl,
			},
			body: input.file.slice(chunk.start, chunk.end + 1),
			duplex: "half",
		} as RequestInit);
		if (!chunkRes.ok) {
			throw new VideoUploadHttpError(await errorMessage(chunkRes), chunkRes.status);
		}

		const { data: chunkData } = (await chunkRes.json()) as {
			data: { complete: boolean; video?: { id: string; thumbnailUrl: string } };
		};
		uploadedBytes += chunk.end - chunk.start + 1;
		onProgress({ uploadedBytes, totalBytes: input.file.size });

		if (chunkData.complete && chunkData.video) {
			youtubeVideoId = chunkData.video.id;
			thumbnailUrl = chunkData.video.thumbnailUrl;
		}
	}

	if (!youtubeVideoId) throw new Error("Upload zakończony bez id wideo");

	const confirmRes = await fetchFn("/api/video/confirm", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ youtubeVideoId, thumbnailUrl }),
	});
	if (!confirmRes.ok) {
		throw new VideoUploadHttpError(await errorMessage(confirmRes), confirmRes.status);
	}
	const { data: video } = (await confirmRes.json()) as {
		data: { youtubeVideoId: string; thumbnailUrl: string };
	};

	return { youtubeVideoId: video.youtubeVideoId, thumbnailUrl: video.thumbnailUrl };
}
