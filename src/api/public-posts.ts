// SPDX-License-Identifier: AGPL-3.0-or-later
import { ApiError, api } from "@/api/client";
import type { Serialized } from "@/api/serialized";
import type { PostWithAuthorAndImages } from "@/db/posts";

export const sharedPostKeys = {
	detail: (id: string) => ["shared-posts", id] as const,
};

/** Post z publicznego linku: tekst, zdjęcia i wideo — bez ankiety, lokalizacji i plików. */
export type SharedPost = Serialized<Omit<PostWithAuthorAndImages, "poll" | "location">>;

export interface SharedPostResponse {
	data: SharedPost;
	meta: { imageAccountHash: string };
}

const PUBLIC_POSTS_URL = "/api/public/posts";
const publicPostUrl = (id: string) => `${PUBLIC_POSTS_URL}/${id}`;

/** null = post nie istnieje (404). */
export async function fetchSharedPost(id: string): Promise<SharedPostResponse | null> {
	try {
		return await api.get<SharedPostResponse>(publicPostUrl(id));
	} catch (error) {
		if (!(error instanceof ApiError)) throw error;
		if (error.status === 404) return null;
		throw new Error("Nie udało się pobrać posta", { cause: error });
	}
}
