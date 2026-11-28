// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { seedRow, setupTestDb, testDb } from "@/test/db";
import { countDeliveriesInWindow, type DeliveryOutcome, recordDelivery } from "./queries";
import { pushDeliveryEvents } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const FROM = new Date("2026-07-07T12:00:00Z");
const TO = new Date("2026-07-14T12:00:00Z");

function seedDelivery(
	id: string,
	outcome: DeliveryOutcome,
	createdAt: Date,
	statusCode: number | null = 201,
) {
	return seedRow(pushDeliveryEvents, {
		id,
		endpoint: `https://web.push/${id}`,
		userId: `user-${id}`,
		outcome,
		statusCode,
		triggerKind: "post",
		createdAt,
	});
}

async function allEvents() {
	return testDb().select().from(pushDeliveryEvents).orderBy(pushDeliveryEvents.id);
}

describe("recordDelivery", () => {
	it("stores the delivery with every field and the current time", async () => {
		const before = Date.now();

		await recordDelivery({
			endpoint: "https://web.push/ep",
			userId: "u-1",
			outcome: "success",
			statusCode: 201,
			triggerKind: "post",
		});

		const [stored, ...rest] = await allEvents();
		expect(rest).toEqual([]);
		expect(stored).toMatchObject({
			endpoint: "https://web.push/ep",
			userId: "u-1",
			outcome: "success",
			statusCode: 201,
			triggerKind: "post",
		});
		expect(stored?.id).toMatch(/^[0-9a-f-]{36}$/);
		expect(stored?.createdAt.getTime() ?? 0).toBeGreaterThanOrEqual(before);
	});

	it("stores statusCode as null when the send threw", async () => {
		await recordDelivery({
			endpoint: "https://web.push/ep",
			userId: "u-1",
			outcome: "failure",
			statusCode: null,
			triggerKind: "mention",
		});

		expect((await allEvents())[0]).toMatchObject({
			outcome: "failure",
			statusCode: null,
			triggerKind: "mention",
		});
	});
});

describe("countDeliveriesInWindow", () => {
	it("counts attempts and successes only inside the window, boundaries included", async () => {
		await seedDelivery("at-from", "success", FROM);
		await seedDelivery("at-to", "gone", TO);
		await seedDelivery("before", "success", new Date(FROM.getTime() - 1));
		await seedDelivery("after", "failure", new Date(TO.getTime() + 1));

		expect(await countDeliveriesInWindow({ from: FROM, to: TO })).toEqual({
			attempts: 2,
			successes: 1,
		});
	});

	it("counts 'gone' and 'failure' as attempts but never as successes", async () => {
		await seedDelivery("ok-1", "success", FROM);
		await seedDelivery("ok-2", "success", FROM);
		await seedDelivery("gone", "gone", FROM, 410);
		await seedDelivery("failed", "failure", FROM, 500);
		await seedDelivery("threw", "failure", FROM, null);

		expect(await countDeliveriesInWindow({ from: FROM, to: TO })).toEqual({
			attempts: 5,
			successes: 2,
		});
	});

	it("returns zeros when nothing was delivered", async () => {
		expect(await countDeliveriesInWindow({ from: FROM, to: TO })).toEqual({
			attempts: 0,
			successes: 0,
		});
	});
});
