// SPDX-License-Identifier: AGPL-3.0-or-later

/** Kategorie rankingu rodziny; kolejność = kolejność kart na stronie statystyk. */
export const LEADERBOARD_CATEGORIES = [
	"posts",
	"comments",
	"photos",
	"reactions",
	"mentions-received",
	"mentions-made",
] as const;

export type LeaderboardCategory = (typeof LEADERBOARD_CATEGORIES)[number];
