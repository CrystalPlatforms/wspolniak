// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { seedRow, seedUser, setupTestDb } from "@/test/db";
import { bookmarks } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

describe("bookmarks constraints", () => {
	it("rejects a second bookmark of the same post by the same user (unique user_id + post_id)", async () => {
		const user = await seedUser();
		await seedRow(bookmarks, { id: "b-1", userId: user.id, postId: "p-1" });

		await expect(
			seedRow(bookmarks, { id: "b-2", userId: user.id, postId: "p-1" }),
		).rejects.toMatchObject({
			cause: { code: "23505", constraint: "bookmarks_user_id_post_id_idx" },
		});
	});
});
