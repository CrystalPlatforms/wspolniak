// SPDX-License-Identifier: AGPL-3.0-or-later
import {
	deleteReaction,
	getReactionCounts,
	getReactionsWithUsers,
	getUserReaction,
	type ReactionTarget,
	upsertReaction,
} from "@/db/post-reactions/queries";
import { upsertReactionSchema } from "@/db/post-reactions/schema";
import { getPostById } from "@/db/posts/queries";
import { createAuthedApi } from "@/hono/factory";
import { orNotFound, parseJson } from "@/hono/http";

const reactionsEndpoint = createAuthedApi();

reactionsEndpoint.post("/:postId/reactions", async (c) => {
	const user = c.get("user");
	const postId = c.req.param("postId");

	await orNotFound(getPostById(postId));

	const data = await parseJson(c, upsertReactionSchema);

	const reaction = await upsertReaction({
		target: { kind: "post", postId },
		userId: user.userId,
		reactionType: data.reactionType,
	});

	return c.json({ data: reaction });
});

reactionsEndpoint.delete("/:postId/reactions", async (c) => {
	const user = c.get("user");
	const postId = c.req.param("postId");

	await orNotFound(getPostById(postId));

	const existed = await deleteReaction({ kind: "post", postId }, user.userId);

	return c.json({ data: { removed: existed } });
});

reactionsEndpoint.get("/:postId/reactions", async (c) => {
	const postId = c.req.param("postId");

	await orNotFound(getPostById(postId));

	const countsMap = await getReactionCounts({ kind: "post", postId });
	return c.json({ data: Object.fromEntries(countsMap) });
});

reactionsEndpoint.get("/:postId/my-reaction", async (c) => {
	const user = c.get("user");
	const postId = c.req.param("postId");

	await orNotFound(getPostById(postId));

	const reaction = await getUserReaction({ kind: "post", postId }, user.userId);
	return c.json({ data: reaction });
});

reactionsEndpoint.get("/:postId/reactions/users", async (c) => {
	const postId = c.req.param("postId");

	await orNotFound(getPostById(postId));

	const reactions = await getReactionsWithUsers({ kind: "post", postId });
	return c.json({ data: reactions });
});

function commentTarget(postId: string, commentId: string): ReactionTarget {
	return { kind: "comment", postId, commentId };
}

reactionsEndpoint.post("/:postId/comments/:commentId/reactions", async (c) => {
	const user = c.get("user");
	const postId = c.req.param("postId");
	const commentId = c.req.param("commentId");

	const data = await parseJson(c, upsertReactionSchema);

	const reaction = await upsertReaction({
		target: commentTarget(postId, commentId),
		userId: user.userId,
		reactionType: data.reactionType,
	});

	return c.json({ data: reaction });
});

reactionsEndpoint.delete("/:postId/comments/:commentId/reactions", async (c) => {
	const user = c.get("user");
	const postId = c.req.param("postId");
	const commentId = c.req.param("commentId");

	const existed = await deleteReaction(commentTarget(postId, commentId), user.userId);

	return c.json({ data: { removed: existed } });
});

reactionsEndpoint.get("/:postId/comments/:commentId/reactions", async (c) => {
	const postId = c.req.param("postId");
	const commentId = c.req.param("commentId");

	const countsMap = await getReactionCounts(commentTarget(postId, commentId));
	return c.json({ data: Object.fromEntries(countsMap) });
});

reactionsEndpoint.get("/:postId/comments/:commentId/my-reaction", async (c) => {
	const user = c.get("user");
	const postId = c.req.param("postId");
	const commentId = c.req.param("commentId");

	const reaction = await getUserReaction(commentTarget(postId, commentId), user.userId);
	return c.json({ data: reaction });
});

reactionsEndpoint.get("/:postId/comments/:commentId/reactions/users", async (c) => {
	const postId = c.req.param("postId");
	const commentId = c.req.param("commentId");

	const reactions = await getReactionsWithUsers(commentTarget(postId, commentId));
	return c.json({ data: reactions });
});

export default reactionsEndpoint;
