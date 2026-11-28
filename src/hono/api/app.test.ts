// SPDX-License-Identifier: AGPL-3.0-or-later
import { Hono } from "hono";

vi.mock("@/db/identity/queries", () => ({
	resolveSessionUser: vi.fn(),
	listMembersForMentions: vi.fn(),
}));

vi.mock("@/db/stats/queries", () => ({
	getLeaderboard: vi.fn(),
}));

import { listMembersForMentions } from "@/db/identity/queries";
import { getLeaderboard } from "@/db/stats/queries";
import { mockSessionUser, SESSION_COOKIE } from "@/test/api-session";
import appEndpoint from "./app";

const mockListMembers = vi.mocked(listMembersForMentions);
const mockGetLeaderboard = vi.mocked(getLeaderboard);

function createApi() {
	const api = new Hono<{ Bindings: { SESSION_SECRET: string } }>().basePath("/api");
	api.route("/app", appEndpoint);
	return api;
}

const env = { SESSION_SECRET: "secret" };
const member = { userId: "u1", name: "Tomek", role: "member" as const };

describe("GET /api/app/users", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockSessionUser(member);
	});

	it("returns active members filtered by ?q=", async () => {
		mockListMembers.mockResolvedValue([
			{ id: "u2", name: "Ania" },
			{ id: "u3", name: "Andrzej" },
		]);

		const api = createApi();
		const res = await api.request(
			"/api/app/users?q=an",
			{ headers: { Cookie: SESSION_COOKIE } },
			env,
		);

		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: Array<{ id: string; name: string }> };
		expect(body.data).toEqual([
			{ id: "u2", name: "Ania" },
			{ id: "u3", name: "Andrzej" },
		]);
		expect(mockListMembers).toHaveBeenCalledWith("an");
	});

	it("returns 401 without session cookie", async () => {
		mockSessionUser(null);
		const api = createApi();
		const res = await api.request("/api/app/users", {}, env);

		expect(res.status).toBe(401);
	});
});

describe("GET /api/app/stats/leaderboard", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockSessionUser(member);
	});

	it("returns all six category leaderboards for a logged-in member", async () => {
		mockGetLeaderboard.mockResolvedValue([{ name: "Tomek", count: 9 }]);

		const api = createApi();
		const res = await api.request(
			"/api/app/stats/leaderboard?limit=3",
			{ headers: { Cookie: SESSION_COOKIE } },
			env,
		);

		expect(res.status).toBe(200);
		const body = (await res.json()) as {
			data: Record<string, Array<{ name: string; count: number }>>;
		};
		expect(Object.keys(body.data).sort()).toEqual([
			"comments",
			"mentions-made",
			"mentions-received",
			"photos",
			"posts",
			"reactions",
		]);
		expect(body.data.posts).toEqual([{ name: "Tomek", count: 9 }]);
		expect(mockGetLeaderboard).toHaveBeenCalledWith("posts", 3);
	});

	it("returns 401 without session cookie", async () => {
		mockSessionUser(null);
		const api = createApi();
		const res = await api.request("/api/app/stats/leaderboard", {}, env);

		expect(res.status).toBe(401);
	});
});
