// SPDX-License-Identifier: AGPL-3.0-or-later
import { canDeleteComment, canEditComment } from "@/core/authorization";
import { AppError } from "@/core/errors";
import { notifyMentions, notifyNewComment } from "@/core/notify";
import {
	type Comment,
	countRepliesByComment,
	createComment,
	createReply,
	getCommentById,
	listCommentsByPost,
	MAX_REPLIES_PER_COMMENT,
	softDeleteComment,
	updateCommentBody,
} from "@/db/comments/queries";
import { createCommentSchema, createReplySchema, updateCommentSchema } from "@/db/comments/schema";
import { createMentions } from "@/db/mentions/queries";
import { getPostById } from "@/db/posts/queries";
import { createAuthedApi } from "@/hono/factory";
import { forbidden, orNotFound, parseJson } from "@/hono/http";

const commentsEndpoint = createAuthedApi();

/** Komentarz z `:commentId` musi istnieć i należeć do posta `:postId` — cudzy traktowany jak brak. */
async function getPostComment(postId: string, commentId: string): Promise<Comment> {
	const comment = await orNotFound(getCommentById(commentId));
	if (comment.postId !== postId) throw new AppError("Not found", 404);
	return comment;
}

commentsEndpoint.get("/:postId/comments", async (c) => {
	const postId = c.req.param("postId");
	await orNotFound(getPostById(postId));

	const commentsList = await listCommentsByPost(postId);
	return c.json({ data: commentsList });
});

commentsEndpoint.post("/:postId/comments/:commentId/replies", async (c) => {
	const user = c.get("user");
	const postId = c.req.param("postId");
	const commentId = c.req.param("commentId");

	await orNotFound(getPostById(postId));
	const parent = await getPostComment(postId, commentId);

	// Płaskie wątki: brak reply-na-reply (parent musi być komentarzem głównym).
	if (parent.parentId !== null) {
		return c.json(
			{ error: "Nie można odpowiedzieć na odpowiedź", details: { code: "reply_on_reply" } },
			422,
		);
	}

	// Limit 5 reply — obowiązuje wszystkich, włącznie z adminem.
	const replyCount = await countRepliesByComment(commentId);
	if (replyCount >= MAX_REPLIES_PER_COMMENT) {
		return c.json(
			{
				error: `Osiągnięto limit ${MAX_REPLIES_PER_COMMENT} odpowiedzi`,
				details: { code: "reply_limit" },
			},
			422,
		);
	}

	const data = await parseJson(c, createReplySchema);

	const reply = await createReply({
		postId,
		parentId: commentId,
		authorId: user.userId,
		body: data.body,
	});

	const mentionUserIds = data.mentions.map((m) => m.userId);
	if (mentionUserIds.length > 0) {
		await createMentions({ postId, commentId: reply.id, userIds: mentionUserIds });
		c.executionCtx.waitUntil(
			notifyMentions(c.env, {
				postId,
				actorId: user.userId,
				actorName: user.name,
				userIds: mentionUserIds,
			}),
		);
	}

	return c.json({ data: reply }, 201);
});

commentsEndpoint.post("/:postId/comments", async (c) => {
	const user = c.get("user");
	const postId = c.req.param("postId");

	const post = await orNotFound(getPostById(postId));

	const data = await parseJson(c, createCommentSchema);

	const comment = await createComment({
		postId,
		authorId: user.userId,
		body: data.body,
	});

	const mentionUserIds = data.mentions.map((m) => m.userId);
	if (mentionUserIds.length > 0) {
		await createMentions({ postId, commentId: comment.id, userIds: mentionUserIds });
		c.executionCtx.waitUntil(
			notifyMentions(c.env, {
				postId,
				actorId: user.userId,
				actorName: user.name,
				userIds: mentionUserIds,
			}),
		);
	}

	c.executionCtx.waitUntil(
		notifyNewComment(c.env, {
			postId,
			postAuthorId: post.authorId,
			authorId: user.userId,
			authorName: user.name,
			snippet: data.body.slice(0, 100),
		}),
	);

	return c.json({ data: comment }, 201);
});

commentsEndpoint.patch("/:postId/comments/:commentId", async (c) => {
	const user = c.get("user");
	const data = await parseJson(c, updateCommentSchema);

	const comment = await getPostComment(c.req.param("postId"), c.req.param("commentId"));

	if (!canEditComment(user, comment)) {
		throw forbidden();
	}

	const updated = await updateCommentBody(comment.id, data.body);
	return c.json({ data: updated });
});

commentsEndpoint.delete("/:postId/comments/:commentId", async (c) => {
	const user = c.get("user");

	const comment = await getPostComment(c.req.param("postId"), c.req.param("commentId"));

	if (!canDeleteComment(user, comment)) {
		throw forbidden();
	}

	await softDeleteComment(comment.id);
	return c.json({ data: { id: comment.id } });
});

export default commentsEndpoint;
