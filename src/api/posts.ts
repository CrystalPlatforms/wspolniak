// SPDX-License-Identifier: AGPL-3.0-or-later
import { ApiError, api } from "@/api/client";
import type { Serialized } from "@/api/serialized";
import type { FeedPageData, FeedPostData } from "@/core/feed";
import type { PostPollResults } from "@/db/posts/polls";
import type { UpdatePostRequest } from "@/db/posts/schema";

export const postKeys = {
	all: ["posts"] as const,
	feed: () => ["posts", "feed"] as const,
	detail: (id: string) => ["posts", "detail", id] as const,
};

export const postsUrl = "/api/app/posts";
export const postUrl = (id: string) => `${postsUrl}/${id}`;

/** Strona feedu i post tak, jak przychodzą do klienta (daty jako ISO). */
export type FeedPage = Serialized<FeedPageData>;
export type PostData = Serialized<FeedPostData>;

export interface PostDetailResponse {
	data: PostData;
	meta: { imageAccountHash: string };
}

/** 404 = post nie istnieje (albo usunięty) → null; inne błędy propagują. */
export async function fetchPost(id: string): Promise<PostDetailResponse | null> {
	try {
		return await api.get<PostDetailResponse>(postUrl(id));
	} catch (error) {
		if (error instanceof ApiError && error.status === 404) return null;
		throw error;
	}
}

export async function deletePost(id: string): Promise<void> {
	await api.delete(postUrl(id));
}

/** Częściowa aktualizacja posta — cała edycja w jednym żądaniu; brak pola = bez zmian. */
export async function updatePost(id: string, body: UpdatePostRequest): Promise<PostData> {
	const { data } = await api.patch<{ data: PostData }>(postUrl(id), body);
	return data;
}

export async function setPostPinned(id: string, pinned: boolean): Promise<void> {
	if (pinned) await api.post(`${postUrl(id)}/pin`);
	else await api.delete(`${postUrl(id)}/pin`);
}

export async function deletePostImage(id: string, imageId: string): Promise<void> {
	await api.delete(`${postUrl(id)}/images/${imageId}`);
}

export async function votePostPoll(id: string, optionIndex: number): Promise<PostPollResults> {
	const { data } = await api.post<{ data: PostPollResults }>(`${postUrl(id)}/poll/vote`, {
		optionIndex,
	});
	return data;
}
