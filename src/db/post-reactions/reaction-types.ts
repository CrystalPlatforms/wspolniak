// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Typy reakcji — plik lekki, bez drizzle (issue #239). Źródło prawdy dla tabeli
 * (post-reactions/table) i UI reakcji (reaction-config). Klient importuje
 * głęboką ścieżką @/db/post-reactions/reaction-types.
 */
export const reactionTypes = ["heart", "laugh", "flame", "wow", "sad"] as const;

export type ReactionType = (typeof reactionTypes)[number];

/** Cel reakcji: cały post albo pojedynczy komentarz w ramach posta. */
export type ReactionTarget =
	| { kind: "post"; postId: string }
	| { kind: "comment"; postId: string; commentId: string };

/** Reakcja z joinem na użytkownika („kto zareagował") — zwracana przez API. */
export interface ReactionWithUser {
	id: string;
	postId: string;
	commentId: string | null;
	userId: string;
	reactionType: ReactionType;
	createdAt: Date;
	updatedAt: Date;
	user: {
		name: string;
	} | null;
}
