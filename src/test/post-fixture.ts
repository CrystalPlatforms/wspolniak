// SPDX-License-Identifier: AGPL-3.0-or-later
import type { PostData } from "@/api/posts";

export const POST_FIXTURE_TIME = "2026-08-21T12:00:00.000Z";

/** Zdjęcie posta w kształcie API (wiersz `post_images`, daty jako ISO). */
export function makePostImage(overrides: Partial<PostData["images"][number]> = {}) {
	return {
		id: "img-1",
		postId: "p1",
		cfImageId: "cf-1",
		displayOrder: 0,
		createdAt: POST_FIXTURE_TIME,
		...overrides,
	};
}

/** Post w kształcie odpowiedzi API (enrichPosts) — pola wymagane wypełnione, reszta przez overrides. */
export function makePost(overrides: Partial<PostData> = {}): PostData {
	return {
		id: "p1",
		authorId: "a1",
		description: "Opis posta",
		createdAt: POST_FIXTURE_TIME,
		updatedAt: POST_FIXTURE_TIME,
		author: { id: "a1", name: "Babcia" },
		images: [],
		videos: [],
		poll: null,
		location: null,
		files: [],
		commentCount: 0,
		...overrides,
	};
}
