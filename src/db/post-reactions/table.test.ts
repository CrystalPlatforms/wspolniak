// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { seedRow, setupTestDb } from "@/test/db";
import { postReactions } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const POST_LEVEL = { postId: "p-1", userId: "u-1", reactionType: "heart" };

describe("post_reactions constraints", () => {
	it("rejects two post-level reactions of the same user on the same post", async () => {
		await seedRow(postReactions, { id: "r-1", ...POST_LEVEL, commentId: null });

		await expect(
			seedRow(postReactions, { id: "r-2", ...POST_LEVEL, commentId: null, reactionType: "flame" }),
		).rejects.toMatchObject({
			cause: { code: "23505", constraint: "post_reactions_post_id_user_id_idx" },
		});
	});

	it("rejects two reactions of the same user on the same comment", async () => {
		await seedRow(postReactions, { id: "r-1", ...POST_LEVEL, commentId: "c-1" });

		await expect(
			seedRow(postReactions, { id: "r-2", ...POST_LEVEL, commentId: "c-1", reactionType: "flame" }),
		).rejects.toMatchObject({
			cause: { code: "23505", constraint: "post_reactions_comment_id_user_id_idx" },
		});
	});

	it("allows a post-level and a comment-level reaction of the same user on the same post", async () => {
		await seedRow(postReactions, { id: "r-1", ...POST_LEVEL, commentId: null });

		await expect(
			seedRow(postReactions, { id: "r-2", ...POST_LEVEL, commentId: "c-1", reactionType: "flame" }),
		).resolves.toBeDefined();
	});
});
