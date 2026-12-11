// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { seedRow, seedUser, setupTestDb, testDb } from "@/test/db";
import {
	createSession,
	deleteExpiredSessions,
	findActiveSession,
	findOrAdoptSession,
	listActiveSessions,
	revokeAllActiveSessions,
	revokeSession,
	touchSession,
} from "./queries";
import {
	SESSION_ACTIVITY_THROTTLE_MS,
	SESSION_INACTIVITY_DAYS,
	SESSION_MAX_AGE_DAYS,
} from "./schema";
import { sessions } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const NOW = new Date("2026-12-11T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

/** Szybkie sianie sesji bez pośrednictwa kodu domeny (id jawny dla asercji). */
function seedSession(userId: string, overrides: Partial<typeof sessions.$inferInsert> = {}) {
	return seedRow(sessions, {
		id: crypto.randomUUID(),
		userId,
		deviceLabel: "Mac · Chrome",
		createdAt: NOW,
		lastActiveAt: NOW,
		...overrides,
	});
}

describe("createSession", () => {
	it("creates a live session with default times = now", async () => {
		const user = await seedUser();
		const session = await createSession({ userId: user.id, deviceLabel: "iPhone · Safari" });

		expect(session.userId).toBe(user.id);
		expect(session.deviceLabel).toBe("iPhone · Safari");
		expect(session.revokedAt).toBeNull();
		expect(session.createdAt.getTime()).toBeGreaterThan(Date.now() - 5000);
		expect(session.lastActiveAt.getTime()).toBeGreaterThan(Date.now() - 5000);
	});
});

describe("findActiveSession", () => {
	it("resolves a live session by id", async () => {
		const user = await seedUser();
		const session = await seedSession(user.id);
		expect(await findActiveSession(session.id, NOW)).toEqual(session);
	});

	it("denies a revoked session", async () => {
		const user = await seedUser();
		const session = await seedSession(user.id, { revokedAt: NOW });
		expect(await findActiveSession(session.id, NOW)).toBeNull();
	});

	it("denies a session older than the max age", async () => {
		const user = await seedUser();
		const session = await seedSession(user.id, {
			createdAt: new Date(NOW.getTime() - (SESSION_MAX_AGE_DAYS + 1) * DAY),
		});
		expect(await findActiveSession(session.id, NOW)).toBeNull();
	});

	it("denies a session idle beyond the inactivity window", async () => {
		const user = await seedUser();
		const session = await seedSession(user.id, {
			createdAt: new Date(NOW.getTime() - (SESSION_INACTIVITY_DAYS + 1) * DAY),
			lastActiveAt: new Date(NOW.getTime() - (SESSION_INACTIVITY_DAYS + 1) * DAY),
		});
		expect(await findActiveSession(session.id, NOW)).toBeNull();
	});
});

describe("findOrAdoptSession", () => {
	it("adopts a legacy cookie as a new record stamped with the login time", async () => {
		const user = await seedUser();
		const loginAt = new Date(NOW.getTime() - 30 * DAY);

		const session = await findOrAdoptSession(user.id, loginAt, "iPhone · Safari", NOW);

		expect(session).toMatchObject({
			userId: user.id,
			deviceLabel: "iPhone · Safari",
			createdAt: loginAt,
			lastActiveAt: loginAt,
			revokedAt: null,
		});
	});

	it("reuses the record on the next request instead of creating a duplicate", async () => {
		const user = await seedUser();
		const loginAt = new Date(NOW.getTime() - 30 * DAY);
		const first = await findOrAdoptSession(user.id, loginAt, "iPhone · Safari", NOW);

		const second = await findOrAdoptSession(user.id, loginAt, "Windows · Firefox", NOW);

		expect(second).toEqual(first);
		const all = await testDb().select().from(sessions);
		expect(all).toHaveLength(1);
	});

	it("refuses to resurrect a revoked session", async () => {
		const user = await seedUser();
		const loginAt = new Date(NOW.getTime() - 30 * DAY);
		await seedSession(user.id, { createdAt: loginAt, revokedAt: NOW });

		const adopted = await findOrAdoptSession(user.id, loginAt, "iPhone · Safari", NOW);

		expect(adopted).toBeNull();
		const all = await testDb().select().from(sessions);
		expect(all).toHaveLength(1);
	});

	it("rejects adoption when the existing record is expired", async () => {
		const user = await seedUser();
		const loginAt = new Date(NOW.getTime() - (SESSION_INACTIVITY_DAYS + 10) * DAY);
		await seedSession(user.id, { createdAt: loginAt, lastActiveAt: loginAt });

		const adopted = await findOrAdoptSession(user.id, loginAt, "iPhone · Safari", NOW);

		expect(adopted).toBeNull();
		const all = await testDb().select().from(sessions);
		expect(all).toHaveLength(1);
	});
});

describe("touchSession", () => {
	it("updates lastActiveAt at most once per throttle window", async () => {
		const user = await seedUser();
		const session = await seedSession(user.id, {
			lastActiveAt: new Date(NOW.getTime() - 120_000),
		});

		expect(await touchSession(session.id, NOW)).toBe(true);
		expect(await touchSession(session.id, NOW)).toBe(false);

		const muchLater = new Date(NOW.getTime() + SESSION_ACTIVITY_THROTTLE_MS + 1000);
		expect(await touchSession(session.id, muchLater)).toBe(true);
	});
});

describe("listActiveSessions", () => {
	it("lists only live sessions, newest activity first", async () => {
		const user = await seedUser();
		const newer = await seedSession(user.id, { lastActiveAt: new Date(NOW.getTime() - 1000) });
		const older = await seedSession(user.id, { lastActiveAt: new Date(NOW.getTime() - 5000) });
		await seedSession(user.id, { revokedAt: NOW });
		await seedSession(user.id, {
			createdAt: new Date(NOW.getTime() - 400 * DAY),
			lastActiveAt: new Date(NOW.getTime() - 70 * DAY),
		});
		expect(await listActiveSessions(user.id, NOW)).toEqual([newer, older]);
	});

	it("returns an empty list for a user with no sessions", async () => {
		const user = await seedUser();
		expect(await listActiveSessions(user.id, NOW)).toEqual([]);
	});
});

describe("revokeSession", () => {
	it("stamps revokedAt on the owner's live session", async () => {
		const user = await seedUser();
		const session = await seedSession(user.id);

		const revoked = await revokeSession(session.id, user.id, NOW);

		expect(revoked?.revokedAt).toEqual(NOW);
		expect(await findActiveSession(session.id, NOW)).toBeNull();
	});

	it("returns null for a foreign, unknown or already-revoked session", async () => {
		const user = await seedUser();
		const stranger = await seedUser();
		const foreign = await seedSession(stranger.id);
		const revoked = await seedSession(user.id, { revokedAt: NOW });

		expect(await revokeSession(foreign.id, user.id, NOW)).toBeNull();
		expect(await revokeSession("no-such-session", user.id, NOW)).toBeNull();
		expect(await revokeSession(revoked.id, user.id, NOW)).toBeNull();
	});
});

describe("revokeAllActiveSessions", () => {
	it("revokes every live session of the user and returns the count", async () => {
		const user = await seedUser();
		await seedSession(user.id);
		await seedSession(user.id);
		await seedSession(user.id, { revokedAt: NOW });
		await seedSession((await seedUser()).id);

		const revokedIds = await revokeAllActiveSessions(user.id, NOW);

		expect(revokedIds).toHaveLength(2);
		const all = await testDb().select().from(sessions);
		expect(all.filter((s) => s.userId === user.id && s.revokedAt === null)).toHaveLength(0);
	});

	it("is idempotent with zero live sessions", async () => {
		const user = await seedUser();
		expect(await revokeAllActiveSessions(user.id, NOW)).toEqual([]);
	});
});

describe("deleteExpiredSessions", () => {
	it("removes exactly the expired records and stale tombstones, keeping live sessions and fresh tombstones", async () => {
		const user = await seedUser();
		const active = await seedSession(user.id);
		const freshTombstone = await seedSession(user.id, {
			revokedAt: new Date(NOW.getTime() - DAY),
		});
		await seedSession(user.id, {
			// wygasła wiekiem: utworzona 366 dni temu
			createdAt: new Date(NOW.getTime() - (SESSION_MAX_AGE_DAYS + 1) * DAY),
			lastActiveAt: new Date(NOW.getTime() - (SESSION_MAX_AGE_DAYS + 1) * DAY),
		});
		await seedSession(user.id, {
			// wygasła bezczynnością: 100 dni życia, 61 dni bez aktywności
			createdAt: new Date(NOW.getTime() - 100 * DAY),
			lastActiveAt: new Date(NOW.getTime() - (SESSION_INACTIVITY_DAYS + 1) * DAY),
		});
		await seedSession(user.id, {
			// stary nagrobek: odwołana ponad 365 dni temu
			createdAt: new Date(NOW.getTime() - 500 * DAY),
			lastActiveAt: new Date(NOW.getTime() - 400 * DAY),
			revokedAt: new Date(NOW.getTime() - (SESSION_MAX_AGE_DAYS + 1) * DAY),
		});

		expect(await deleteExpiredSessions(NOW)).toBe(3);

		const remainingIds = (await testDb().select().from(sessions)).map((s) => s.id).sort();
		expect(remainingIds).toEqual([active.id, freshTombstone.id].sort());
	});

	it("leaves a session untouched one day before either expiry threshold", async () => {
		const user = await seedUser();
		const young = await seedSession(user.id, {
			createdAt: new Date(NOW.getTime() - (SESSION_MAX_AGE_DAYS - 1) * DAY),
			lastActiveAt: NOW,
		});
		const recentlyUsed = await seedSession(user.id, {
			createdAt: new Date(NOW.getTime() - 200 * DAY),
			lastActiveAt: new Date(NOW.getTime() - (SESSION_INACTIVITY_DAYS - 1) * DAY),
		});

		expect(await deleteExpiredSessions(NOW)).toBe(0);

		const remainingIds = (await testDb().select().from(sessions)).map((s) => s.id).sort();
		expect(remainingIds).toEqual([young.id, recentlyUsed.id].sort());
	});
});
