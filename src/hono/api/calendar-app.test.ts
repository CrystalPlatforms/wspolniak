// SPDX-License-Identifier: AGPL-3.0-or-later
import { Hono } from "hono";
import { listCalendarEvents } from "@/db/calendar";
import { mockSessionUser, SESSION_COOKIE } from "@/test/api-session";
import calendarAppEndpoint from "./calendar-app";

vi.mock("@/db/identity/queries", () => ({
	resolveSessionUser: vi.fn(),
}));

vi.mock("@/db/calendar", () => ({
	listCalendarEvents: vi.fn(),
}));

/**
 * Założenia (#163 Kalendarz v2): GET /api/app/calendar dostępny dla każdego
 * zalogowanego członka (widok kalendarza), CRUD zostaje wyłącznie adminowy
 * na /api/admin/calendar. Tu istnieje TYLKO GET — mutacje 404.
 */
const mockList = vi.mocked(listCalendarEvents);

function createApi() {
	return new Hono<{ Bindings: { SESSION_SECRET: string } }>()
		.basePath("/api")
		.route("/app/calendar", calendarAppEndpoint);
}

beforeEach(() => {
	vi.clearAllMocks();
	mockSessionUser({ userId: "u2", name: "Kasia", role: "member" });
});

describe("GET /api/app/calendar", () => {
	it("returns the events for a regular member", async () => {
		mockList.mockResolvedValue([
			{
				id: "e1",
				title: "Urodziny",
				description: null,
				day: 15,
				month: 3,
				createdAt: new Date(),
				updatedAt: new Date(),
			},
		]);

		const res = await createApi().request(
			"/api/app/calendar",
			{ headers: { Cookie: SESSION_COOKIE } },
			{ SESSION_SECRET: "secret" },
		);

		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: { id: string; title: string }[] };
		expect(body.data).toHaveLength(1);
		expect(body.data[0]?.title).toBe("Urodziny");
		expect(mockList).toHaveBeenCalledTimes(1);
	});

	it("returns 401 without a session", async () => {
		mockSessionUser(null);

		const res = await createApi().request("/api/app/calendar", {}, { SESSION_SECRET: "secret" });

		expect(res.status).toBe(401);
		expect(mockList).not.toHaveBeenCalled();
	});
});

describe("mutacje poza GET", () => {
	it("does not expose POST on the app endpoint (CRUD stays admin-only)", async () => {
		const res = await createApi().request(
			"/api/app/calendar",
			{
				method: "POST",
				headers: { Cookie: SESSION_COOKIE, "Content-Type": "application/json" },
				body: JSON.stringify({ title: "X", day: 1, month: 1 }),
			},
			{ SESSION_SECRET: "secret" },
		);

		expect(res.status).toBe(404);
	});
});
