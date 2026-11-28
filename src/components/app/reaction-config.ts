// SPDX-License-Identifier: AGPL-3.0-or-later
import { type ReactionType, reactionTypes } from "@/db/post-reactions/reaction-types";

export interface ReactionConfigEntry {
	/** Polska etykieta (aria-label, dialogi). Obrazek emoji = slug typu (/public/emoji). */
	label: string;
}

export const REACTION_CONFIG: Record<ReactionType, ReactionConfigEntry> = {
	heart: { label: "serce" },
	laugh: { label: "śmiech" },
	flame: { label: "ogień" },
	wow: { label: "zdziwienie" },
	sad: { label: "smutek" },
};

export const REACTION_ORDER: readonly ReactionType[] = reactionTypes;
