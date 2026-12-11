// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { Hono } from "hono";
import { notifySessionsRevoked } from "@/core/notify";
import { revokeSession } from "@/db/sessions";
import { sessions } from "@/db/sessions/table";
import { mockSessionUser, SESSION_COOKIE } from "@/test/api-session";
import { seedRow, seedUser, setupTestDb } from "@/test/db";
import sessionsEndpoint from "./sessions";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

vi.mock("@/db/identity/queries", () => ({
	resolveSessionUser: vi.fn(),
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
	const api = new Hono<{ Bindings: Record<string, never> }>().basePath("/api");
	api.route("/app/sessions", sessionsEndpoint);
	return api;
}

/** Żądanie „zalogowane" sesją u1; sessionId = numer sesji w mocku rozpoznawania. */
async function request(path: string, method = "GET", sessionId?: string) {
	mockSessionUser({ userId: "u1", name: "Kasia", role: "member", sessionId });
	return createApi().request(
		path,
		{ method, headers: { Cookie: SESSION_COOKIE } },
		{
			SESSION_SECRET: "secret",
		},
		executionCtx,
	);
}

/** Szybkie sianie sesji użytkownika u1. */
function seedU1(overrides: Partial<typeof sessions.$inferInsert> = {}) {
	return seedRow(sessions, {
		id: crypto.randomUUID(),
		userId: "u1",
		deviceLabel: "Mac · Chrome",
		createdAt: NOW,
		lastActiveAt: NOW,
		...overrides,
	});
}

beforeEach(() => vi.clearAllMocks());

describe("GET /api/app/sessions", () => {
	it("returns only the member's active sessions with the current flag and sorting", async () => {
		await seedUser({ id: "u1" });
		const current = await seedU1({
			deviceLabel: "iPhone · Safari",
			lastActiveAt: new Date(NOW.getTime() + 5000),
		});
		await seedU1({ revokedAt: NOW });
		const other = await seedU1({ lastActiveAt: NOW });

		const res = await request("/api/app/sessions", "GET", current.id);

		expect(res.status).toBe(200);
		const body = (await res.json()) as {
			data: Array<{ id: string; deviceLabel: string; lastActiveAt: string; current: boolean }>;
		};
		expect(body.data).toEqual([
			{
				id: current.id,
				deviceLabel: "iPhone · Safari",
				lastActiveAt: current.lastActiveAt.toISOString(),
				current: true,
			},
			{
				id: other.id,
				deviceLabel: "Mac · Chrome",
				lastActiveAt: other.lastActiveAt.toISOString(),
				current: false,
			},
		]);
	});
});

describe("DELETE /api/app/sessions/:id", () => {
	it("revokes an own non-current session (200, nagrobek w bazie)", async () => {
		await seedUser({ id: "u1" });
		const target = await seedU1();
		await seedU1();
		const res = await request(`/api/app/sessions/${target.id}`, "DELETE", "sess-current");
		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: { id: string } };
		expect(body.data.id).toBe(target.id);
	});

	it("notifies the revoked device in the background after a successful revocation", async () => {
		await seedUser({ id: "u1" });
		const target = await seedU1();

		await request(`/api/app/sessions/${target.id}`, "DELETE", "sess-current");

		expect(waitUntil).toHaveBeenCalledTimes(1);
		expect(mockNotifySessionsRevoked).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
			userId: "u1",
			sessionIds: [target.id],
		});
	});

	it("does not notify when the revocation is rejected", async () => {
		await seedUser({ id: "u1" });
		const current = await seedU1();

		expect((await request(`/api/app/sessions/${current.id}`, "DELETE", current.id)).status).toBe(
			400,
		);
		expect((await request("/api/app/sessions/unknown-id", "DELETE")).status).toBe(404);

		expect(waitUntil).not.toHaveBeenCalled();
		expect(mockNotifySessionsRevoked).not.toHaveBeenCalled();
	});

	it("returns 400 for the current session and leaves it untouched", async () => {
		await seedUser({ id: "u1" });
		const current = await seedU1();
		const res = await request(`/api/app/sessions/${current.id}`, "DELETE", current.id);
		expect(res.status).toBe(400);
		const body = (await res.json()) as { error: string };
		expect(body.error).toContain("Bieżącej sesji nie można odwołać");
		const stillActive = await revokeSession(current.id, "u1", NOW);
		expect(stillActive).not.toBeNull();
	});

	it("returns 404 for a foreign, unknown or already-revoked session", async () => {
		await seedUser({ id: "u1" });
		await seedUser({ id: "u2" });
		const foreign = await seedRow(sessions, {
			id: crypto.randomUUID(),
			userId: "u2",
			deviceLabel: "Linux · Firefox",
			createdAt: NOW,
			lastActiveAt: NOW,
		});
		const revoked = await seedU1({ revokedAt: NOW });

		expect((await request(`/api/app/sessions/${foreign.id}`, "DELETE")).status).toBe(404);
		expect((await request("/api/app/sessions/unknown-id", "DELETE")).status).toBe(404);
		expect((await request(`/api/app/sessions/${revoked.id}`, "DELETE")).status).toBe(404);
	});
});
