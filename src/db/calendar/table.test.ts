// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { seedRow, setupTestDb } from "@/test/db";
import { calendarReminderLog } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

describe("calendar_reminder_log constraints", () => {
	it("rejects two log rows for the same event, type and day (unique event_id + type + fired_for)", async () => {
		const firedFor = new Date("2026-03-15T00:00:00Z");
		await seedRow(calendarReminderLog, { id: "log-1", eventId: "evt-1", type: "on_day", firedFor });

		await expect(
			seedRow(calendarReminderLog, { id: "log-2", eventId: "evt-1", type: "on_day", firedFor }),
		).rejects.toMatchObject({
			cause: { code: "23505", constraint: "calendar_reminder_log_event_id_type_fired_for_idx" },
		});
	});
});
