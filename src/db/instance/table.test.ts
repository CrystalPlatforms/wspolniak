// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { sql } from "drizzle-orm";
import { seedRow, setupTestDb, testDb } from "@/test/db";
import { instanceConfig } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

describe("instance_config constraints", () => {
	it("rejects a config row without the family name", async () => {
		await expect(
			testDb().execute(sql`insert into instance_config (id) values ('inst-1')`),
		).rejects.toMatchObject({
			cause: { code: "23502", column: "family_name" },
		});
	});

	it("rejects a second config row with the same id", async () => {
		await seedRow(instanceConfig, { id: "inst-1", familyName: "Kowalscy" });

		await expect(
			seedRow(instanceConfig, { id: "inst-1", familyName: "Inni" }),
		).rejects.toMatchObject({
			cause: { code: "23505", constraint: "instance_config_pkey" },
		});
	});

	it("starts the instance as not set up, out of maintenance and timestamped", async () => {
		const before = Date.now();

		const row = await seedRow(instanceConfig, { id: "inst-1", familyName: "Kowalscy" });

		expect(row.setupCompleted).toBe(false);
		expect(row.maintenanceMode).toBe(false);
		expect(row.shareCode).toBeNull();
		expect(row.youtubeChannelId).toBeNull();
		expect(row.createdAt.getTime()).toBeGreaterThanOrEqual(before);
	});
});
