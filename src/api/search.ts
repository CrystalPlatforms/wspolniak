// SPDX-License-Identifier: AGPL-3.0-or-later
import { api } from "@/api/client";
import type { Serialized } from "@/api/serialized";
import type { AlbumMatch } from "@/db/albums";
import type { CommentMatch } from "@/db/comments";
import type { PostMatch } from "@/db/posts";

export const searchKeys = {
	results: (q: string | undefined) => ["search", q] as const,
};

export interface SearchResponse {
	data: {
		posts: Serialized<PostMatch>[];
		comments: Serialized<CommentMatch>[];
		albums: Serialized<AlbumMatch>[];
	};
	meta: { imageAccountHash: string };
}

const SEARCH_URL = "/api/app/search";

export function searchAll(query: string): Promise<SearchResponse> {
	return api.get<SearchResponse>(`${SEARCH_URL}?q=${encodeURIComponent(query)}`);
}
