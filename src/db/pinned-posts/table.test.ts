// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { seedRow, setupTestDb } from "@/test/db";
import { pinnedPosts } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

describe("pinned_posts constraints", () => {
	it("rejects pinning the same post twice (unique post_id)", async () => {
		await seedRow(pinnedPosts, { id: "pin-1", postId: "p-1" });

		await expect(seedRow(pinnedPosts, { id: "pin-2", postId: "p-1" })).rejects.toMatchObject({
			cause: { code: "23505", constraint: "pinned_posts_post_id_idx" },
		});
	});
});
