// SPDX-License-Identifier: AGPL-3.0-or-later

import { enrichPosts } from "@/core/feed";
import {
	createBookmark,
	createBookmarkSchema,
	deleteBookmark,
	listBookmarksForUser,
} from "@/db/bookmarks";
import { getPostById, listPostsByIds } from "@/db/posts/queries";
import { createAuthedApi } from "@/hono/factory";
import { orNotFound, parseJson } from "@/hono/http";

const bookmarksEndpoint = createAuthedApi();

// POST /bookmarks — zapisz posta do Biblioteki (idempotentny).
bookmarksEndpoint.post("/", async (c) => {
	const user = c.get("user");
	const data = await parseJson(c, createBookmarkSchema);

	await orNotFound(getPostById(data.postId));

	await createBookmark({ userId: user.userId, postId: data.postId });
	return c.json({ data: { saved: true } }, 201);
});

// DELETE /bookmarks/:postId — usuń posta z Biblioteki (tylko własna zakładka).
bookmarksEndpoint.delete("/:postId", async (c) => {
	const user = c.get("user");
	const postId = c.req.param("postId");

	await orNotFound(deleteBookmark(user.userId, postId));
	return c.json({ data: { saved: false } });
});

// GET /bookmarks — zapisane posty usera, najnowsze pierwsze (pełny kształt jak w feedzie).
// meta.imageAccountHash pozwala Bibliotece budować URL-e zdjęć bez osobnego zapytania (#127).
bookmarksEndpoint.get("/", async (c) => {
	const user = c.get("user");
	const userBookmarks = await listBookmarksForUser(user.userId);
	const posts = await listPostsByIds(userBookmarks.map((b) => b.postId));
	const enriched = await enrichPosts(posts, user.userId);
	return c.json({
		data: enriched,
		meta: { imageAccountHash: c.env.CLOUDFLARE_IMAGES_ACCOUNT_HASH },
	});
});

export default bookmarksEndpoint;
