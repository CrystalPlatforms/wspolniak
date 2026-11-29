// SPDX-License-Identifier: AGPL-3.0-or-later
import { api, apiRequest } from "@/api/client";
import type { ChunkRange, ForwardChunkResult } from "@/core/youtube/upload";
import type { ConfirmVideoRequest, StartUploadRequest } from "@/db/video-uploads/schema";

const videoUrl = (path: string) => `/api/video/${path}`;

/** Adres startu OAuth YouTube — href linka „Połącz YouTube" w panelu admina. */
export function youtubeOAuthStartUrl(): string {
	return videoUrl("oauth/start");
}

/** Wideo po uploadzie — dane z YouTube osadzane w poście (#194). */
export type UploadedVideo = ConfirmVideoRequest;

/** Start sesji resumable; zwraca adres sesji do nagłówka `x-upload-session` kolejnych chunków. */
export async function startVideoUpload(input: StartUploadRequest): Promise<string> {
	const { data } = await api.post<{ data: { sessionUrl: string } }>(
		videoUrl("upload-session"),
		input,
	);
	return data.sessionUrl;
}

export async function uploadVideoChunk(input: {
	sessionUrl: string;
	range: ChunkRange;
	chunk: Blob;
}): Promise<ForwardChunkResult> {
	const { data } = await apiRequest<{ data: ForwardChunkResult }>(videoUrl("upload-chunk"), {
		method: "PUT",
		headers: {
			"content-range": `bytes ${input.range.start}-${input.range.end}/${input.range.total}`,
			"x-upload-session": input.sessionUrl,
		},
		body: input.chunk,
		duplex: "half",
	} as RequestInit);
	return data;
}

/** Passthrough (#194): serwer nic nie zapisuje, tylko potwierdza dane z ostatniego chunka. */
export async function confirmVideoUpload(input: ConfirmVideoRequest): Promise<UploadedVideo> {
	const { data } = await api.post<{ data: UploadedVideo }>(videoUrl("confirm"), input);
	return data;
}
