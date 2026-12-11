// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { Hono } from "hono";
import { notifySessionsRevoked } from "@/core/notify";
import { sessions } from "@/db/sessions/table";
import { mockSessionUser, SESSION_COOKIE } from "@/test/api-session";
import { seedRow, seedUser, setupTestDb } from "@/test/db";
import adminEndpoint from "./admin";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

vi.mock("@/db/identity/queries", () => ({
	resolveSessionUser: vi.fn(),
	createMember: vi.fn(),
	listActiveMembers: vi.fn(),
	regenerateMemberToken: vi.fn(),
	softDeleteMember: vi.fn(),
	updateMemberName: vi.fn(),
}));

// Push o wylogowaniu leci przez c.executionCtx — Hono rzuca bez kontekstu wykonania.
vi.mock("@/core/notify", () => ({ notifySessionsRevoked: vi.fn() }));

const mockNotifySessionsRevoked = vi.mocked(notifySessionsRevoked);
const waitUntil = vi.fn();
const executionCtx = {
	waitUntil,
	passThroughOnException: () => {},
} as unknown as ExecutionContext;

const NOW = new Date("2026-12-11T12:00:00Z");

function createApi() {
	const api = new Hono<{ Bindings: { SESSION_SECRET: string } }>().basePath("/api");
	api.route("/admin", adminEndpoint);
	return api;
}

/** Żądanie jako admin u1 (sesję decyduje mock). */
function adminRequest(path: string, method = "GET") {
	mockSessionUser({ userId: "u1", name: "Tomek", role: "admin" });
	return createApi().request(
		path,
		{ method, headers: { Cookie: SESSION_COOKIE } },
		{
			SESSION_SECRET: "secret",
		},
		executionCtx,
	);
}

/** Żądanie jako członek u2 — do ścieżek 403. */
function memberRequest(path: string, method = "GET") {
	mockSessionUser({ userId: "u2", name: "Kasia", role: "member" });
	return createApi().request(
		path,
		{ method, headers: { Cookie: SESSION_COOKIE } },
		{
			SESSION_SECRET: "secret",
		},
		executionCtx,
	);
}

/** Szybkie sianie sesji wybranego użytkownika. */
function seedSessionOf(userId: string, overrides: Partial<typeof sessions.$inferInsert> = {}) {
	return seedRow(sessions, {
		id: crypto.randomUUID(),
		userId,
		deviceLabel: "Mac · Chrome",
		createdAt: NOW,
		lastActiveAt: NOW,
		...overrides,
	});
}

beforeEach(() => vi.clearAllMocks());

describe("GET /api/admin/members/:id/sessions", () => {
	it("lists the member's active sessions without the current flag", async () => {
		await seedUser({ id: "u2" });
		const s1 = await seedSessionOf("u2", { lastActiveAt: new Date(NOW.getTime() + 5000) });
		const s2 = await seedSessionOf("u2");
		await seedSessionOf("u2", { revokedAt: NOW });

		const res = await adminRequest("/api/admin/members/u2/sessions");

		expect(res.status).toBe(200);
		const body = (await res.json()) as {
			data: Array<{
				id: string;
				deviceLabel: string;
				lastActiveAt: string;
				createdAt: string;
				current?: boolean;
			}>;
		};
		expect(body.data).toEqual([
			{
				id: s1.id,
				deviceLabel: "Mac · Chrome",
				lastActiveAt: s1.lastActiveAt.toISOString(),
				createdAt: s1.createdAt.toISOString(),
			},
			{
				id: s2.id,
				deviceLabel: "Mac · Chrome",
				lastActiveAt: s2.lastActiveAt.toISOString(),
				createdAt: s2.createdAt.toISOString(),
			},
		]);
	});

	it("denies a member with 403", async () => {
		await seedUser({ id: "u2" });
		await seedSessionOf("u2");

		const res = await memberRequest("/api/admin/members/u2/sessions");

		expect(res.status).toBe(403);
	});
});

describe("DELETE /api/admin/members/:id/sessions/:sid", () => {
	it("revokes the member's session as the admin and notifies the device", async () => {
		await seedUser({ id: "u2" });
		const target = await seedSessionOf("u2");

		const res = await adminRequest(`/api/admin/members/u2/sessions/${target.id}`, "DELETE");

		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: { id: string } };
		expect(body.data.id).toBe(target.id);
		expect(waitUntil).toHaveBeenCalledTimes(1);
		expect(mockNotifySessionsRevoked).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
			userId: "u2",
			sessionIds: [target.id],
		});
	});

	it("does not notify when the revocation misses (404)", async () => {
		await seedUser({ id: "u2" });
		const other = await seedSessionOf("u3");

		expect((await adminRequest("/api/admin/members/u2/sessions/unknown", "DELETE")).status).toBe(
			404,
		);
		expect(
			(await adminRequest(`/api/admin/members/u2/sessions/${other.id}`, "DELETE")).status,
		).toBe(404);

		expect(waitUntil).not.toHaveBeenCalled();
		expect(mockNotifySessionsRevoked).not.toHaveBeenCalled();
	});

	it("returns 404 for a foreign or unknown session", async () => {
		await seedUser({ id: "u2" });
		const other = await seedSessionOf("u3");

		expect((await adminRequest("/api/admin/members/u2/sessions/unknown", "DELETE")).status).toBe(
			404,
		);
		expect(
			(await adminRequest(`/api/admin/members/u2/sessions/${other.id}`, "DELETE")).status,
		).toBe(404);
	});
});

describe("POST /api/admin/members/:id/sessions/revoke-all", () => {
	it("revokes all active sessions of the member, returns the count and notifies the devices", async () => {
		await seedUser({ id: "u2" });
		await seedSessionOf("u2");
		await seedSessionOf("u2");
		await seedSessionOf("u2", { revokedAt: NOW });
		await seedSessionOf("u3");

		const res = await adminRequest("/api/admin/members/u2/sessions/revoke-all", "POST");

		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: { revoked: number } };
		expect(body.data.revoked).toBe(2);
		expect(waitUntil).toHaveBeenCalledTimes(1);
		expect(mockNotifySessionsRevoked).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
			userId: "u2",
			sessionIds: expect.any(Array),
		});
	});

	it("is idempotent at zero and denies a member with 403", async () => {
		await seedUser({ id: "u2" });
		await seedSessionOf("u2", { revokedAt: NOW });

		const res = await adminRequest("/api/admin/members/u2/sessions/revoke-all", "POST");
		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: { revoked: number } };
		expect(body.data.revoked).toBe(0);

		const memberRes = await memberRequest("/api/admin/members/u2/sessions/revoke-all", "POST");
		expect(memberRes.status).toBe(403);
	});
});
