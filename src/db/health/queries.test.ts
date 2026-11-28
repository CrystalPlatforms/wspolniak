// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node

import { getDb } from "@/db/setup";
import { setupTestDb } from "@/test/db";
import { checkDatabase } from "./queries";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: vi.fn(() => testDb()) };
});

describe("checkDatabase", () => {
	it("reports connected when the database answers the probe query", async () => {
		expect(await checkDatabase()).toBe("connected");
	});

	it("reports disconnected instead of throwing when the probe fails", async () => {
		vi.mocked(getDb).mockImplementationOnce(() => {
			throw new Error("connection refused");
		});

		expect(await checkDatabase()).toBe("disconnected");
		expect(await checkDatabase()).toBe("connected");
	});
});
