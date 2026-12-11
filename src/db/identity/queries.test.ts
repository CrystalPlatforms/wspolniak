// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { eq } from "drizzle-orm";
import { UnexpectedResultError } from "@/core/errors";
import { createSession, revokeSession } from "@/db/sessions";
import { sessions } from "@/db/sessions/table";
import { hmacSha256Base64Url, sha256Hex } from "@/lib/crypto";
import { textToBase64Url } from "@/lib/encoding";
import { seedUser, setupTestDb, testDb } from "@/test/db";
import {
	createMember,
	createUser,
	findActiveUserById,
	findUserByTokenHash,
	getActiveAdmin,
	listActiveMembers,
	listMembersForMentions,
	regenerateMemberToken,
	resolveSessionUser,
	softDeleteMember,
	updateMemberName,
} from "./queries";
import { createSessionCookie } from "./session";
import { users } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const SECRET = "test-secret-at-least-32-characters-long";

async function storedUser(id: string) {
	const rows = await testDb().select().from(users).where(eq(users.id, id));
	return rows[0];
}

describe("createUser", () => {
	it("stores the user with a generated id and returns the stored row", async () => {
		const user = await createUser({ name: "Tomek", role: "admin", tokenHash: "abc123" });

		expect(user).toMatchObject({
			name: "Tomek",
			role: "admin",
			tokenHash: "abc123",
			deletedAt: null,
		});
		expect(user.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
		expect(await findActiveUserById(user.id)).toEqual(user);
	});
});

describe("createMember", () => {
	it("creates a member whose magic link token resolves to them", async () => {
		const { user, plaintextToken } = await createMember("Kasia");

		expect(user.role).toBe("member");
		expect(user.tokenHash).toBe(await sha256Hex(plaintextToken));
		expect(await findUserByTokenHash(user.tokenHash)).toEqual(user);
	});
});

describe("listActiveMembers", () => {
	it("lists only non-deleted members, oldest first", async () => {
		const oldest = await seedUser({ name: "Ania", createdAt: new Date("2026-01-01T10:00:00Z") });
		const newest = await seedUser({ name: "Kasia", createdAt: new Date("2026-03-01T10:00:00Z") });
		await seedUser({
			name: "Tomek",
			deletedAt: new Date("2026-04-01T10:00:00Z"),
			createdAt: new Date("2026-02-01T10:00:00Z"),
		});

		expect(await listActiveMembers()).toEqual([oldest, newest]);
	});

	it("returns an empty array when there are no users", async () => {
		expect(await listActiveMembers()).toEqual([]);
	});
});

describe("regenerateMemberToken", () => {
	it("invalidates the old token and makes the new one resolve to the member", async () => {
		const { user, plaintextToken: oldToken } = await createMember("Kasia");

		const { plaintextToken: newToken } = await regenerateMemberToken(user.id);

		expect(newToken).not.toBe(oldToken);
		expect(await findUserByTokenHash(await sha256Hex(oldToken))).toBeNull();
		expect(await findUserByTokenHash(await sha256Hex(newToken))).toEqual(await storedUser(user.id));
	});
});

describe("softDeleteMember", () => {
	it("stamps deletedAt and hides the member from every active lookup while the row stays", async () => {
		const before = new Date();
		const admin = await seedUser({ role: "admin", name: "Tomek" });

		await softDeleteMember(admin.id);

		const stored = await storedUser(admin.id);
		expect(stored?.deletedAt).toBeInstanceOf(Date);
		expect(stored?.deletedAt?.getTime() ?? 0).toBeGreaterThanOrEqual(before.getTime());
		expect(await findActiveUserById(admin.id)).toBeNull();
		expect(await findUserByTokenHash(stored?.tokenHash ?? "")).toBeNull();
		expect(await getActiveAdmin()).toBeNull();
		expect(await listActiveMembers()).toEqual([]);
		expect(await listMembersForMentions()).toEqual([]);
	});
});

describe("updateMemberName", () => {
	it("stores the new name and returns the updated row", async () => {
		const user = await seedUser({ name: "Kasia" });

		const updated = await updateMemberName(user.id, "Kasia Nowa");

		expect(updated).toEqual(await storedUser(user.id));
		expect(updated.name).toBe("Kasia Nowa");
	});

	it("rejects when the user does not exist", async () => {
		await expect(updateMemberName("u-nobody", "Ktoś")).rejects.toThrow(UnexpectedResultError);
	});
});

describe("findActiveUserById", () => {
	it("returns null for an unknown id and for a soft-deleted user", async () => {
		const deleted = await seedUser({ deletedAt: new Date() });

		expect(await findActiveUserById("u-nobody")).toBeNull();
		expect(await findActiveUserById(deleted.id)).toBeNull();
	});
});

describe("findUserByTokenHash", () => {
	it("returns null for an unknown hash and for a soft-deleted user", async () => {
		const deleted = await seedUser({ tokenHash: "deleted-hash", deletedAt: new Date() });

		expect(await findUserByTokenHash("unknown-hash")).toBeNull();
		expect(await findUserByTokenHash(deleted.tokenHash)).toBeNull();
	});
});

describe("resolveSessionUser", () => {
	it("returns id, name and role from the database, not from the cookie", async () => {
		const user = await seedUser({ role: "admin", name: "Tomek" });
		const cookie = await createSessionCookie(
			{ id: user.id, name: "Stare imię", role: "member" },
			SECRET,
		);

		await expect(resolveSessionUser(cookie, SECRET)).resolves.toEqual({
			userId: user.id,
			name: "Tomek",
			role: "admin",
			iat: expect.any(Number),
			sessionId: expect.any(String),
		});
	});

	it("returns null for a cookie signed with another secret", async () => {
		const user = await seedUser();
		const cookie = await createSessionCookie(user, SECRET);

		expect(await resolveSessionUser(cookie, "other-secret-that-is-long-enough")).toBeNull();
	});

	it("returns null when the account is soft-deleted", async () => {
		const user = await seedUser();
		const cookie = await createSessionCookie(user, SECRET);
		await softDeleteMember(user.id);

		expect(await resolveSessionUser(cookie, SECRET)).toBeNull();
	});

	it("returns null without a token", async () => {
		await seedUser();

		expect(await resolveSessionUser(undefined, SECRET)).toBeNull();
		expect(await resolveSessionUser("not-a-jwt", SECRET)).toBeNull();
	});
});

describe("resolveSessionUser — rejestr sesji", () => {
	const UA =
		"Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

	/** Legacy ciasteczko z jawnym iat (adopcja), podpisane testowym sekretem. */
	async function legacyCookie(userId: string, iat: number) {
		const header = textToBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
		const payload = textToBase64Url(
			JSON.stringify({ userId, name: "Ktoś", role: "member", iat, exp: iat + 365 * 24 * 60 * 60 }),
		);
		const signingInput = `${header}.${payload}`;
		return `${signingInput}.${await hmacSha256Base64Url(SECRET, signingInput)}`;
	}

	it("validates a sessionId cookie against the registry and touches the record", async () => {
		const user = await seedUser();
		const session = await createSession({ userId: user.id, deviceLabel: "Mac · Chrome" });
		const cookie = await createSessionCookie(
			{ id: user.id, name: user.name, role: user.role },
			SECRET,
			session.id,
		);
		const stale = new Date(Date.now() - 120_000);
		await testDb().update(sessions).set({ lastActiveAt: stale }).where(eq(sessions.id, session.id));

		const resolved = await resolveSessionUser(cookie, SECRET);

		expect(resolved?.sessionId).toBe(session.id);
		const stored = await testDb().select().from(sessions).where(eq(sessions.id, session.id));
		expect(stored[0]?.lastActiveAt.getTime()).toBeGreaterThan(stale.getTime());
	});

	it("adopts a legacy cookie exactly once, with the device label from the request UA", async () => {
		const user = await seedUser();
		const iat = Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60;
		const cookie = await legacyCookie(user.id, iat);

		const resolved = await resolveSessionUser(cookie, SECRET, UA);

		expect(resolved?.sessionId).toBeTypeOf("string");
		const all = await testDb().select().from(sessions);
		expect(all).toHaveLength(1);
		expect(all[0]).toMatchObject({
			userId: user.id,
			deviceLabel: "iPhone · Safari",
			createdAt: new Date(iat * 1000),
		});
	});

	it("does not duplicate the adopted record on the next request", async () => {
		const user = await seedUser();
		const iat = Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60;
		const cookie = await legacyCookie(user.id, iat);

		await resolveSessionUser(cookie, SECRET, UA);
		await resolveSessionUser(cookie, SECRET, UA);

		const all = await testDb().select().from(sessions);
		expect(all).toHaveLength(1);
	});

	it("a revoked record blocks resurrection for the legacy cookie", async () => {
		const user = await seedUser();
		const iat = Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60;
		const loginAt = new Date(iat * 1000);
		const session = await createSession({
			userId: user.id,
			deviceLabel: "Mac · Chrome",
			createdAt: loginAt,
			lastActiveAt: loginAt,
		});
		await revokeSession(session.id, user.id, new Date());

		const resolved = await resolveSessionUser(await legacyCookie(user.id, iat), SECRET, UA);

		expect(resolved).toBeNull();
		const all = await testDb().select().from(sessions);
		expect(all).toHaveLength(1);
	});
});

describe("getActiveAdmin", () => {
	it("returns the admin among the members", async () => {
		await seedUser({ name: "Kasia" });
		const admin = await seedUser({ name: "Tomek", role: "admin" });

		expect(await getActiveAdmin()).toEqual(admin);
	});

	it("returns null when there is no admin", async () => {
		await seedUser({ name: "Kasia" });

		expect(await getActiveAdmin()).toBeNull();
	});
});

describe("listMembersForMentions", () => {
	it("matches a name fragment case-insensitively and lists everyone sorted by name", async () => {
		const kasia = await seedUser({ name: "Kasia" });
		const ania = await seedUser({ name: "Ania" });
		const tomek = await seedUser({ name: "Tomek" });

		expect(await listMembersForMentions("ASI")).toEqual([{ id: kasia.id, name: "Kasia" }]);
		expect(await listMembersForMentions("   ")).toEqual([
			{ id: ania.id, name: "Ania" },
			{ id: kasia.id, name: "Kasia" },
			{ id: tomek.id, name: "Tomek" },
		]);
	});

	it("excludes soft-deleted members even when they match", async () => {
		const deleted = await seedUser({ name: "Kasia", deletedAt: new Date() });
		await seedUser({ name: "Kasis" });

		const result = await listMembersForMentions("kasi");

		expect(result.map((user) => user.id)).not.toContain(deleted.id);
		expect(result).toHaveLength(1);
	});

	it("caps the list at 20 members", async () => {
		for (let i = 0; i < 25; i++) {
			await seedUser({ name: `Członek ${String(i).padStart(2, "0")}` });
		}

		const result = await listMembersForMentions();

		expect(result).toHaveLength(20);
		expect(result.map((user) => user.name)).toEqual(
			Array.from({ length: 20 }, (_, i) => `Członek ${String(i).padStart(2, "0")}`),
		);
	});
});
