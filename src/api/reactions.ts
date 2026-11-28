// SPDX-License-Identifier: AGPL-3.0-or-later
import { api } from "@/api/client";
import { commentUrl } from "@/api/comments";
import { postUrl } from "@/api/posts";
import type { Serialized } from "@/api/serialized";
import type { ReactionTarget, ReactionWithUser } from "@/db/post-reactions/queries";
import type { ReactionType } from "@/db/post-reactions/reaction-types";
import type { UpsertReactionRequest } from "@/db/post-reactions/schema";

function targetKey(target: ReactionTarget): readonly string[] {
	return target.kind === "post"
		? ["reactions", "post", target.postId]
		: ["reactions", "comment", target.postId, target.commentId];
}

export const reactionKeys = {
	counts: (target: ReactionTarget) => [...targetKey(target), "counts"] as const,
	mine: (target: ReactionTarget) => [...targetKey(target), "mine"] as const,
	users: (target: ReactionTarget) => [...targetKey(target), "users"] as const,
};

function targetUrl(target: ReactionTarget): string {
	return target.kind === "post"
		? postUrl(target.postId)
		: commentUrl(target.postId, target.commentId);
}

const reactionsUrl = (target: ReactionTarget) => `${targetUrl(target)}/reactions`;

export type ReactionCounts = Partial<Record<ReactionType, number>>;

/** Mój głos — typ reakcji pilnuje enum schematu zapisu (`upsertReactionSchema`); null = brak. */
export type MyReaction = { reactionType: ReactionType } | null;

export async function fetchReactionCounts(target: ReactionTarget): Promise<ReactionCounts> {
	const { data } = await api.get<{ data?: ReactionCounts }>(reactionsUrl(target));
	return data ?? {};
}

export async function fetchMyReaction(target: ReactionTarget): Promise<MyReaction> {
	const { data } = await api.get<{ data: MyReaction }>(`${targetUrl(target)}/my-reaction`);
	return data;
}

export async function fetchReactionUsers(
	target: ReactionTarget,
): Promise<Serialized<ReactionWithUser>[]> {
	const { data } = await api.get<{ data: Serialized<ReactionWithUser>[] }>(
		`${reactionsUrl(target)}/users`,
	);
	return data;
}

export async function setReaction(
	target: ReactionTarget,
	input: UpsertReactionRequest,
): Promise<void> {
	await api.post(reactionsUrl(target), input);
}

export async function unsetReaction(target: ReactionTarget): Promise<void> {
	await api.delete(reactionsUrl(target));
}
