// SPDX-License-Identifier: AGPL-3.0-or-later
import { ApiError } from "@/api/client";
import {
	confirmVideoUpload,
	startVideoUpload,
	type UploadedVideo,
	uploadVideoChunk,
} from "@/api/video";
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

export interface VideoUploadProgress {
	uploadedBytes: number;
	totalBytes: number;
}

export type { UploadedVideo };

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

/**
 * Pełny lifecycle uploadu wideo (deep module, testowalny bez Reacta):
 * 1. `POST /upload-session` — limit dzienny + start sesji resumable.
 * 2. `PUT /upload-chunk` per chunk (Worker proxy → YouTube), `onProgress` po każdym.
 * 3. `POST /confirm` — passthrough (#194): NIC nie zapisuje, zwraca id + miniaturę,
 *    które klient osadza w payloadzie posta.
 *
 * Błąd HTTP na którymś kroku → rzucany jako `VideoUploadHttpError` (inne błędy propagują).
 */
export async function runVideoUpload(
	input: VideoUploadInput,
	onProgress: (p: VideoUploadProgress) => void,
): Promise<UploadedVideo> {
	try {
		const plan = planChunks(input.file.size, VIDEO_CHUNK_SIZE_BYTES);

		const sessionUrl = await startVideoUpload({
			title: input.title,
			description: input.description,
			size: input.file.size,
			mime: input.file.type || "video/mp4",
		});

		let youtubeVideoId = "";
		let thumbnailUrl = "";
		let uploadedBytes = 0;

		for (const chunk of plan) {
			const chunkData = await uploadVideoChunk({
				sessionUrl,
				range: chunk,
				chunk: input.file.slice(chunk.start, chunk.end + 1),
			});
			uploadedBytes += chunk.end - chunk.start + 1;
			onProgress({ uploadedBytes, totalBytes: input.file.size });

			if (chunkData.complete && chunkData.video) {
				youtubeVideoId = chunkData.video.id;
				thumbnailUrl = chunkData.video.thumbnailUrl;
			}
		}

		if (!youtubeVideoId) throw new Error("Upload zakończony bez id wideo");

		return await confirmVideoUpload({ youtubeVideoId, thumbnailUrl });
	} catch (error) {
		if (error instanceof ApiError) {
			throw new VideoUploadHttpError(error.message, error.status);
		}
		throw error;
	}
}
