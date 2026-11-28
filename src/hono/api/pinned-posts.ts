// SPDX-License-Identifier: AGPL-3.0-or-later
import { canPinPost } from "@/core/authorization";
import { pinPost, unpinPost } from "@/db/pinned-posts";
import { getPostById } from "@/db/posts/queries";
import { createAuthedApi } from "@/hono/factory";
import { forbidden, orNotFound } from "@/hono/http";

const pinnedPostsEndpoint = createAuthedApi();

pinnedPostsEndpoint.post("/:id/pin", async (c) => {
	if (!canPinPost(c.get("user"))) {
		throw forbidden();
	}

	const post = await orNotFound(getPostById(c.req.param("id")));

	await pinPost(post.id);
	return c.json({ data: { id: post.id, pinned: true } });
});

pinnedPostsEndpoint.delete("/:id/pin", async (c) => {
	if (!canPinPost(c.get("user"))) {
		throw forbidden();
	}

	const postId = c.req.param("id");
	await unpinPost(postId);
	return c.json({ data: { id: postId, pinned: false } });
});

export default pinnedPostsEndpoint;
