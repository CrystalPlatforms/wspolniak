// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { eq } from "drizzle-orm";
import { seedRow, setupTestDb, testDb } from "@/test/db";
import {
	claimReminder,
	createCalendarEvent,
	deleteCalendarEvent,
	findEventsByDayMonth,
	listCalendarEvents,
	updateCalendarEvent,
} from "./queries";
import { calendarEvents, calendarReminderLog } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const OLD = new Date("2026-01-01T10:00:00Z");

function seedEvent(id: string, day: number, month: number, title = `Wydarzenie ${id}`) {
	return seedRow(calendarEvents, {
		id,
		title,
		day,
		month,
		createdAt: OLD,
		updatedAt: OLD,
	});
}

function reminderLog(eventId: string) {
	return testDb()
		.select()
		.from(calendarReminderLog)
		.where(eq(calendarReminderLog.eventId, eventId));
}

describe("createCalendarEvent", () => {
	it("stores the event and returns it with a generated id and timestamps", async () => {
		const event = await createCalendarEvent({
			title: "Urodziny",
			description: "Tort",
			day: 15,
			month: 3,
		});

		expect(event).toMatchObject({ title: "Urodziny", description: "Tort", day: 15, month: 3 });
		expect(event.id).toMatch(/^[0-9a-f-]{36}$/);
		expect(event.createdAt).toBeInstanceOf(Date);
		expect(await findEventsByDayMonth(15, 3)).toEqual([event]);
	});

	it("stores a missing description as null", async () => {
		const event = await createCalendarEvent({
			title: "Rocznica",
			description: null,
			day: 1,
			month: 12,
		});

		expect(event.description).toBeNull();
	});
});

describe("listCalendarEvents", () => {
	it("orders events by month, then day", async () => {
		await seedEvent("mar-15", 15, 3);
		await seedEvent("jan-20", 20, 1);
		await seedEvent("mar-01", 1, 3);
		await seedEvent("jan-05", 5, 1);

		const result = await listCalendarEvents();

		expect(result.map((event) => event.id)).toEqual(["jan-05", "jan-20", "mar-01", "mar-15"]);
	});

	it("returns an empty array when there are no events", async () => {
		expect(await listCalendarEvents()).toEqual([]);
	});
});

describe("findEventsByDayMonth", () => {
	it("returns only the events of that exact day and month", async () => {
		const march = await seedEvent("mar-15", 15, 3);
		await seedEvent("apr-15", 15, 4);
		await seedEvent("mar-16", 16, 3);

		expect(await findEventsByDayMonth(15, 3)).toEqual([march]);
		expect(await findEventsByDayMonth(29, 2)).toEqual([]);
	});
});

describe("updateCalendarEvent", () => {
	it("updates only the given fields and bumps updatedAt", async () => {
		await seedEvent("evt-1", 15, 3);
		const before = new Date();

		const updated = await updateCalendarEvent("evt-1", { title: "Nowy tytuł", day: 20 });

		expect(updated).toMatchObject({
			id: "evt-1",
			title: "Nowy tytuł",
			day: 20,
			month: 3,
			createdAt: OLD,
		});
		expect(updated?.updatedAt.getTime() ?? 0).toBeGreaterThanOrEqual(before.getTime());
	});

	it("returns null for an unknown id", async () => {
		expect(await updateCalendarEvent("evt-missing", { title: "X" })).toBeNull();
	});
});

describe("deleteCalendarEvent", () => {
	it("deletes the event together with its reminder log and returns the deleted event", async () => {
		const event = await seedEvent("evt-1", 15, 3);
		const other = await seedEvent("evt-2", 20, 4);
		const day = new Date("2026-03-15T00:00:00Z");
		await claimReminder("evt-1", "on_day", day);
		await claimReminder("evt-2", "on_day", day);

		const deleted = await deleteCalendarEvent("evt-1");

		expect(deleted).toEqual(event);
		expect(await listCalendarEvents()).toEqual([other]);
		expect(await reminderLog("evt-1")).toEqual([]);
		expect(await reminderLog("evt-2")).toHaveLength(1);
	});

	it("returns null for an unknown id", async () => {
		expect(await deleteCalendarEvent("evt-missing")).toBeNull();
	});
});

describe("claimReminder", () => {
	const DAY = new Date("2026-03-15T00:00:00Z");

	it("grants the first claim and refuses the second one for the same event, type and day", async () => {
		await seedEvent("evt-1", 15, 3);

		const first = await claimReminder("evt-1", "on_day", DAY);
		const second = await claimReminder("evt-1", "on_day", DAY);

		expect(first).toMatchObject({ eventId: "evt-1", type: "on_day", firedFor: DAY });
		expect(first?.id).toEqual(expect.any(String));
		expect(second).toBeNull();
		expect(await reminderLog("evt-1")).toEqual([first]);
	});

	it("claims independently per type, per day and per event", async () => {
		await seedEvent("evt-1", 15, 3);
		await seedEvent("evt-2", 15, 3);
		const nextDay = new Date("2026-03-16T00:00:00Z");

		await claimReminder("evt-1", "on_day", DAY);
		await claimReminder("evt-1", "week_before", DAY);
		await claimReminder("evt-1", "on_day", nextDay);
		await claimReminder("evt-2", "on_day", DAY);

		const log = await testDb()
			.select({
				eventId: calendarReminderLog.eventId,
				type: calendarReminderLog.type,
				firedFor: calendarReminderLog.firedFor,
			})
			.from(calendarReminderLog)
			.orderBy(calendarReminderLog.eventId, calendarReminderLog.type);
		expect(log).toEqual([
			{ eventId: "evt-1", type: "on_day", firedFor: DAY },
			{ eventId: "evt-1", type: "on_day", firedFor: nextDay },
			{ eventId: "evt-1", type: "week_before", firedFor: DAY },
			{ eventId: "evt-2", type: "on_day", firedFor: DAY },
		]);
	});

	it("grants exactly one claim when several runs race for the same reminder", async () => {
		await seedEvent("evt-1", 15, 3);

		const results = await Promise.all(
			Array.from({ length: 5 }, () => claimReminder("evt-1", "on_day", DAY)),
		);

		expect(results.filter((row) => row !== null)).toHaveLength(1);
		expect(await reminderLog("evt-1")).toHaveLength(1);
	});
});
