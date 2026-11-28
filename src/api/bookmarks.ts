// SPDX-License-Identifier: AGPL-3.0-or-later
import { api } from "@/api/client";
import type { PostData } from "@/api/posts";
import type { CreateBookmarkRequest } from "@/db/bookmarks/schema";

export const bookmarkKeys = {
	all: ["bookmarks"] as const,
	list: () => ["bookmarks", "list"] as const,
};

const bookmarksUrl = "/api/app/bookmarks";

export interface BookmarksResponse {
	data: PostData[];
	meta: { imageAccountHash: string };
}

export function fetchBookmarks(): Promise<BookmarksResponse> {
	return api.get(bookmarksUrl);
}

export async function saveBookmark(postId: string): Promise<void> {
	await api.post(bookmarksUrl, { postId } satisfies CreateBookmarkRequest);
}

export async function removeBookmark(postId: string): Promise<void> {
	await api.delete(`${bookmarksUrl}/${postId}`);
}
