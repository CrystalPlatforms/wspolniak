// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { eq } from "drizzle-orm";
import { seedRow, seedUser, setupTestDb, testDb } from "@/test/db";
import {
	deleteSubscriptionByEndpoint,
	getActiveSubscriptions,
	getSubscriptionsByUserId,
	saveSubscription,
} from "./queries";
import { pushSubscriptions } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const ENDPOINT = "https://web.push.apple.com/new-endpoint";

async function seedSubscription(
	userId: string,
	endpoint: string,
	overrides: { p256dh?: string; auth?: string; sessionId?: string | null } = {},
) {
	return seedRow(pushSubscriptions, {
		id: crypto.randomUUID(),
		userId,
		endpoint,
		p256dh: overrides.p256dh ?? "p1",
		auth: overrides.auth ?? "a1",
		...(overrides.sessionId !== undefined ? { sessionId: overrides.sessionId } : {}),
	});
}

function endpoints(rows: { endpoint: string }[]) {
	return rows.map((row) => row.endpoint);
}

async function storedSubscriptions() {
	return testDb().select().from(pushSubscriptions).orderBy(pushSubscriptions.endpoint);
}

describe("saveSubscription", () => {
	it("stores the subscription and returns the stored row", async () => {
		const user = await seedUser();

		const saved = await saveSubscription({
			userId: user.id,
			endpoint: ENDPOINT,
			p256dh: "p1",
			auth: "a1",
		});

		expect(saved).toMatchObject({
			userId: user.id,
			endpoint: ENDPOINT,
			p256dh: "p1",
			auth: "a1",
		});
		expect(await storedSubscriptions()).toEqual([saved]);
	});

	it("replaces the user's other subscriptions, so one device per user", async () => {
		const user = await seedUser();
		await seedSubscription(user.id, "https://web.push.apple.com/stale-1");
		await seedSubscription(user.id, "https://web.push.apple.com/stale-2");

		await saveSubscription({ userId: user.id, endpoint: ENDPOINT, p256dh: "p1", auth: "a1" });

		expect(endpoints(await storedSubscriptions())).toEqual([ENDPOINT]);
	});

	it("leaves other users' subscriptions alone", async () => {
		const user = await seedUser();
		const other = await seedUser();
		const foreign = await seedSubscription(other.id, "https://web.push.other/keep");

		await saveSubscription({ userId: user.id, endpoint: ENDPOINT, p256dh: "p1", auth: "a1" });

		expect(await storedSubscriptions()).toEqual([
			expect.objectContaining({ endpoint: ENDPOINT }),
			foreign,
		]);
	});

	it("updates the keys and the owner when the same endpoint subscribes again", async () => {
		const first = await seedUser();
		const second = await seedUser();
		await saveSubscription({ userId: first.id, endpoint: ENDPOINT, p256dh: "old", auth: "old" });

		const saved = await saveSubscription({
			userId: second.id,
			endpoint: ENDPOINT,
			p256dh: "new",
			auth: "new",
		});

		expect(saved).toMatchObject({ userId: second.id, p256dh: "new", auth: "new" });
		expect(await storedSubscriptions()).toEqual([saved]);
	});

	it("binds the subscription to the given session id", async () => {
		const user = await seedUser();

		const saved = await saveSubscription({
			userId: user.id,
			endpoint: ENDPOINT,
			p256dh: "p1",
			auth: "a1",
			sessionId: "sess-1",
		});

		expect(saved.sessionId).toBe("sess-1");
	});

	it("refreshes the session binding when the same endpoint re-subscribes from a new session", async () => {
		const user = await seedUser();
		await saveSubscription({
			userId: user.id,
			endpoint: ENDPOINT,
			p256dh: "p1",
			auth: "a1",
			sessionId: "sess-1",
		});

		const resaved = await saveSubscription({
			userId: user.id,
			endpoint: ENDPOINT,
			p256dh: "p2",
			auth: "a2",
			sessionId: "sess-2",
		});

		expect(resaved.sessionId).toBe("sess-2");
		expect(await storedSubscriptions()).toHaveLength(1);
	});
});

describe("deleteSubscriptionByEndpoint", () => {
	it("removes the subscription with that endpoint and reports true", async () => {
		const user = await seedUser();
		await seedSubscription(user.id, ENDPOINT);
		const kept = await seedSubscription(user.id, "https://web.push.other/keep");

		expect(await deleteSubscriptionByEndpoint(ENDPOINT)).toBe(true);
		expect(await storedSubscriptions()).toEqual([kept]);
	});

	it("reports false when no subscription uses the endpoint", async () => {
		expect(await deleteSubscriptionByEndpoint("https://web.push.other/none")).toBe(false);
	});
});

describe("getActiveSubscriptions", () => {
	it("returns the subscriptions of every active member except the excluded user", async () => {
		const author = await seedUser();
		const member = await seedUser();
		const other = await seedUser();
		const mine = await seedSubscription(author.id, "https://web.push/mine");
		const theirs = await seedSubscription(member.id, "https://web.push/theirs");
		const others = await seedSubscription(other.id, "https://web.push/others");

		const result = await getActiveSubscriptions(author.id);

		expect(result).toEqual([theirs, others]);
		expect(endpoints(result)).not.toContain(mine.endpoint);
	});

	it("skips the subscriptions of removed members — their devices get no pushes", async () => {
		const author = await seedUser();
		const removed = await seedUser({ deletedAt: new Date() });
		const live = await seedUser();
		await seedSubscription(removed.id, "https://web.push/removed");
		const kept = await seedSubscription(live.id, "https://web.push/live");

		const result = await getActiveSubscriptions(author.id);

		expect(result).toEqual([kept]);
	});

	it("returns only the subscription columns — the joined user row stays out", async () => {
		const author = await seedUser({ tokenHash: "secret-token-hash" });
		const member = await seedUser({ tokenHash: "member-token-hash" });
		const subscription = await seedSubscription(member.id, "https://web.push/theirs");

		const [row, ...rest] = await getActiveSubscriptions(author.id);

		expect(rest).toEqual([]);
		expect(row).toEqual(subscription);
		expect(Object.keys(row ?? {}).sort()).toEqual([
			"auth",
			"createdAt",
			"endpoint",
			"id",
			"p256dh",
			"sessionId",
			"userId",
		]);
	});
});

describe("getSubscriptionsByUserId", () => {
	it("returns every subscription of the user", async () => {
		const user = await seedUser();
		await seedSubscription(user.id, "https://web.push/a");
		const other = await seedUser();
		await seedSubscription(other.id, "https://web.push/b");

		expect(endpoints(await getSubscriptionsByUserId(user.id))).toEqual(["https://web.push/a"]);
		expect(await getSubscriptionsByUserId("u-none")).toEqual([]);
	});

	it("returns nothing for a removed member — targeted pushes must not reach them either", async () => {
		const removed = await seedUser({ deletedAt: new Date() });
		await seedSubscription(removed.id, "https://web.push/removed");
		const stored = await testDb()
			.select()
			.from(pushSubscriptions)
			.where(eq(pushSubscriptions.userId, removed.id));
		expect(stored).toHaveLength(1);

		expect(await getSubscriptionsByUserId(removed.id)).toEqual([]);
	});
});
