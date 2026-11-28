// SPDX-License-Identifier: AGPL-3.0-or-later
import { z } from "zod";

const memberName = z.string("Name is required").trim().min(1, "Name is required");

/** Body `POST /api/admin/members`. */
export const createMemberSchema = z.object({ name: memberName });

/** Body `PATCH /api/admin/members/:id`. */
export const updateMemberNameSchema = z.object({
	name: memberName.max(30, "Name max 30 characters"),
});

export type CreateMemberRequest = z.infer<typeof createMemberSchema>;
export type UpdateMemberNameRequest = z.infer<typeof updateMemberNameSchema>;
