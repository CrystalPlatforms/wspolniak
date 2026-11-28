// SPDX-License-Identifier: AGPL-3.0-or-later
import { api } from "@/api/client";
import type { Serialized } from "@/api/serialized";
import type {
	CommentWithAuthor as CommentReplyRow,
	CommentThread as CommentThreadRow,
} from "@/db/comments/queries";
import type {
	CreateCommentRequest,
	CreateReplyRequest,
	UpdateCommentRequest,
} from "@/db/comments/schema";

export const commentKeys = {
	list: (postId: string) => ["comments", postId] as const,
};

const commentsUrl = (postId: string) => `/api/app/posts/${postId}/comments`;
export const commentUrl = (postId: string, commentId: string) =>
	`${commentsUrl(postId)}/${commentId}`;

/** Komentarz główny z API z płaskimi odpowiedziami (daty jako ISO). */
export type CommentThread = Serialized<CommentThreadRow>;

/** Odpowiedź w wątku — serwer nie dokleja jej własnych `replies` (wątki płaskie). */
export type CommentReply = Serialized<CommentReplyRow>;

export async function fetchComments(postId: string): Promise<CommentThread[]> {
	const { data } = await api.get<{ data: CommentThread[] }>(commentsUrl(postId));
	return data;
}

export async function addComment(postId: string, input: CreateCommentRequest): Promise<void> {
	await api.post(commentsUrl(postId), input);
}

export async function addReply(
	postId: string,
	commentId: string,
	input: CreateReplyRequest,
): Promise<void> {
	await api.post(`${commentUrl(postId, commentId)}/replies`, input);
}

export async function updateComment(
	postId: string,
	commentId: string,
	input: UpdateCommentRequest,
): Promise<void> {
	await api.patch(commentUrl(postId, commentId), input);
}

export async function deleteComment(postId: string, commentId: string): Promise<void> {
	await api.delete(commentUrl(postId, commentId));
}
