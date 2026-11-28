// SPDX-License-Identifier: AGPL-3.0-or-later
import { z } from "zod";
import { MAX_MENTIONS, MAX_MENTIONS_MESSAGE, mentionSchema } from "@/db/mentions/schema";

/** Limit długości komentarza i odpowiedzi — jedno źródło prawdy dla serwera i formularzy. */
export const MAX_COMMENT_LENGTH = 1000;

const commentBody = z
	.string()
	.min(1, "Komentarz nie może być pusty")
	.max(MAX_COMMENT_LENGTH, `Komentarz może mieć maksymalnie ${MAX_COMMENT_LENGTH} znaków`);

export const createCommentSchema = z.object({
	body: commentBody,
	mentions: z.array(mentionSchema).max(MAX_MENTIONS, MAX_MENTIONS_MESSAGE).default([]),
});

export type CreateCommentRequest = z.infer<typeof createCommentSchema>;

export const updateCommentSchema = z.object({
	body: commentBody,
});

export type UpdateCommentRequest = z.infer<typeof updateCommentSchema>;

export const createReplySchema = z.object({
	body: z
		.string()
		.min(1, "Odpowiedź nie może być pusta")
		.max(MAX_COMMENT_LENGTH, `Odpowiedź może mieć maksymalnie ${MAX_COMMENT_LENGTH} znaków`),
	mentions: z.array(mentionSchema).max(MAX_MENTIONS, MAX_MENTIONS_MESSAGE).default([]),
});

export type CreateReplyRequest = z.infer<typeof createReplySchema>;
