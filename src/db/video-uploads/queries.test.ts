// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { seedRow, seedUser, setupTestDb, testDb } from "@/test/db";
import { countTodayUTC, logUploadEvent, utcDayStart } from "./queries";
import { videoUploadEvents } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const HOUR = 3_600_000;
const NOW = new Date("2026-07-14T15:00:00Z");
const MIDNIGHT = new Date("2026-07-14T00:00:00Z");

function seedUploadEvent(id: string, authorId: string, createdAt: Date) {
	return seedRow(videoUploadEvents, { id, authorId, createdAt });
}

describe("utcDayStart", () => {
	it("returns UTC midnight of the given day, whatever the runtime timezone", () => {
		expect(utcDayStart(new Date("2026-07-14T23:30:00Z"))).toEqual(new Date("2026-07-14T00:00:00Z"));
		expect(utcDayStart(new Date("2026-07-15T00:00:00Z"))).toEqual(new Date("2026-07-15T00:00:00Z"));
		expect(utcDayStart(new Date("2026-12-31T23:59:59Z"))).toEqual(new Date("2026-12-31T00:00:00Z"));
	});
});

describe("countTodayUTC", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it("counts the events since UTC midnight of `now` and ignores yesterday's", async () => {
		const admin = await seedUser();
		await seedUploadEvent("e-midnight", admin.id, MIDNIGHT);
		await seedUploadEvent("e-morning", admin.id, new Date(NOW.getTime() - HOUR));
		await seedUploadEvent("e-yesterday", admin.id, new Date(MIDNIGHT.getTime() - 1));
		await seedUploadEvent("e-last-week", admin.id, new Date(NOW.getTime() - 7 * 24 * HOUR));

		expect(await countTodayUTC(NOW)).toBe(2);
	});

	it("counts the events of every author — the limit is per instance, not per user", async () => {
		const ania = await seedUser({ name: "Ania" });
		const tomek = await seedUser({ name: "Tomek" });
		await seedUploadEvent("e-1", ania.id, MIDNIGHT);
		await seedUploadEvent("e-2", tomek.id, MIDNIGHT);
		await seedUploadEvent("e-3", tomek.id, MIDNIGHT);

		expect(await countTodayUTC(NOW)).toBe(3);
	});

	it("uses the current time when `now` is not given", async () => {
		vi.setSystemTime(NOW);
		const admin = await seedUser();
		await seedUploadEvent("e-today", admin.id, new Date(NOW.getTime() - HOUR));
		await seedUploadEvent("e-yesterday", admin.id, new Date(MIDNIGHT.getTime() - 1));

		expect(await countTodayUTC()).toBe(1);
	});

	it("is 0 on a day without uploads", async () => {
		expect(await countTodayUTC(NOW)).toBe(0);
	});
});

describe("logUploadEvent", () => {
	it("appends an event for the author stamped with the current time", async () => {
		const admin = await seedUser();
		const before = Date.now();

		await logUploadEvent(admin.id);

		const rows = await testDb().select().from(videoUploadEvents);
		expect(rows).toHaveLength(1);
		expect(rows[0]).toMatchObject({ authorId: admin.id });
		const createdAt = rows[0]?.createdAt.getTime() ?? 0;
		expect(createdAt).toBeGreaterThanOrEqual(before);
		expect(createdAt).toBeLessThanOrEqual(Date.now());
	});

	it("feeds the daily counter", async () => {
		const admin = await seedUser();
		await logUploadEvent(admin.id);
		await logUploadEvent(admin.id);

		expect(await countTodayUTC()).toBe(2);
	});
});
