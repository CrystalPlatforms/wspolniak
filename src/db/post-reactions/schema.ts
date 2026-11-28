// SPDX-License-Identifier: AGPL-3.0-or-later
import { z } from "zod";
import { reactionTypes } from "./table";

/** Body `PUT/POST …/reactions` — jeden z dozwolonych typów reakcji. */
export const upsertReactionSchema = z.object({
	reactionType: z.enum(reactionTypes),
});

export type UpsertReactionRequest = z.infer<typeof upsertReactionSchema>;
