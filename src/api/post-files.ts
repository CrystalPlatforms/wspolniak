// SPDX-License-Identifier: AGPL-3.0-or-later
import { ApiError, apiRequest } from "@/api/client";
import { postUrl } from "@/api/posts";
import type { PostFileMeta } from "@/db/post-files/schema";

/** Upload załącznika (#243): multipart z jednym plikiem; zwraca metadane do pola `files` posta. */
export async function uploadPostFile(file: File): Promise<PostFileMeta> {
	const formData = new FormData();
	formData.append("file", file, file.name);
	const { data } = await apiRequest<{ data: PostFileMeta }>("/api/app/post-files", {
		method: "POST",
		body: formData,
	});
	return data;
}

/** Bajty załącznika z prywatnego bucketa — tylko autoryzowaną trasą API (sesją), nigdy wprost z R2. */
export async function fetchPostFile(postId: string, fileId: string): Promise<Blob> {
	const response = await fetch(`${postUrl(postId)}/files/${fileId}`);
	if (!response.ok) {
		throw new ApiError(response.status, "Nie udało się pobrać pliku");
	}
	return response.blob();
}
