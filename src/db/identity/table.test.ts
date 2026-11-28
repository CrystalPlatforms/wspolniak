// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { seedRow, seedUser, setupTestDb } from "@/test/db";
import { users } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

describe("users constraints", () => {
	it("rejects two users with the same magic link token hash (unique token_hash)", async () => {
		await seedUser({ tokenHash: "same-hash" });

		await expect(seedUser({ tokenHash: "same-hash" })).rejects.toMatchObject({
			cause: { code: "23505", constraint: "users_token_hash_unique" },
		});
	});

	it("fills created_at with the current time and the AI flags with false", async () => {
		const before = Date.now();

		const user = await seedRow(users, { id: "u-1", name: "Tomek", role: "member", tokenHash: "h" });

		expect(user.deletedAt).toBeNull();
		expect(user.aiOptIn).toBe(false);
		expect(user.aiBlocked).toBe(false);
		expect(user.createdAt.getTime()).toBeGreaterThanOrEqual(before);
		expect(user.createdAt.getTime()).toBeLessThanOrEqual(Date.now());
	});
});
