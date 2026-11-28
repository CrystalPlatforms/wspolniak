// SPDX-License-Identifier: AGPL-3.0-or-later
import { Hono } from "hono";
import { createCalendarEvent, deleteCalendarEvent, updateCalendarEvent } from "@/db/calendar";
import { mockSessionUser, SESSION_COOKIE } from "@/test/api-session";
import calendarEndpoint from "./calendar";

vi.mock("@/db/identity/queries", () => ({
	resolveSessionUser: vi.fn(),
}));

vi.mock("@/db/calendar", async () => {
	const actual =
		await vi.importActual<typeof import("@/db/calendar/schema")>("@/db/calendar/schema");
	return {
		createCalendarEvent: vi.fn(),
		createCalendarEventSchema: actual.createCalendarEventSchema,
		deleteCalendarEvent: vi.fn(),
		updateCalendarEvent: vi.fn(),
		updateCalendarEventSchema: actual.updateCalendarEventSchema,
	};
});

const mockCreate = vi.mocked(createCalendarEvent);
const mockUpdate = vi.mocked(updateCalendarEvent);
const mockDelete = vi.mocked(deleteCalendarEvent);

const admin = { userId: "u1", name: "Tomek", role: "admin" } as const;
const member = { userId: "u2", name: "Kasia", role: "member" } as const;

const event = {
	id: "e1",
	title: "Urodziny",
	description: null,
	day: 15,
	month: 3,
	createdAt: new Date(),
	updatedAt: new Date(),
};

function createApi() {
	return new Hono<{ Bindings: { SESSION_SECRET: string } }>()
		.basePath("/api")
		.route("/admin/calendar", calendarEndpoint);
}

function adminRequest(path: string, method = "GET", payload?: unknown) {
	const hasBody = payload !== undefined;
	return createApi().request(
		path,
		{
			method,
			headers: {
				Cookie: SESSION_COOKIE,
				...(hasBody ? { "Content-Type": "application/json" } : {}),
			},
			...(hasBody ? { body: JSON.stringify(payload) } : {}),
		},
		{ SESSION_SECRET: "secret" },
	);
}

async function errorBody(res: Response) {
	return (await res.json()) as { error: string };
}

beforeEach(() => {
	vi.clearAllMocks();
	mockSessionUser({ ...admin });
});

describe("POST /api/admin/calendar", () => {
	it("creates an event and returns it", async () => {
		mockCreate.mockResolvedValue(event);

		const res = await adminRequest("/api/admin/calendar", "POST", {
			title: "Urodziny",
			day: 15,
			month: 3,
		});

		expect(res.status).toBe(201);
		const body = (await res.json()) as { data: { id: string; title: string } };
		expect(body.data.title).toBe("Urodziny");
		expect(mockCreate).toHaveBeenCalledWith(
			expect.objectContaining({ title: "Urodziny", day: 15, month: 3 }),
		);
	});

	const invalidBodies: [string, unknown, string][] = [
		["missing title", { day: 15, month: 3 }, "Invalid input: expected string, received undefined"],
		["blank title", { title: "  ", day: 15, month: 3 }, "Tytuł jest wymagany"],
		["day out of range", { title: "X", day: 32, month: 3 }, "Too big: expected number to be <=31"],
		[
			"month out of range",
			{ title: "X", day: 15, month: 13 },
			"Too big: expected number to be <=12",
		],
		["body that is not an object", [], "Invalid input: expected object, received array"],
	];

	it.each(
		invalidBodies,
	)("returns 400 with the first Zod message for %s", async (_label, payload, message) => {
		const res = await adminRequest("/api/admin/calendar", "POST", payload);

		expect(res.status).toBe(400);
		expect(mockCreate).not.toHaveBeenCalled();
		expect(await errorBody(res)).toEqual({ error: message });
	});

	it("returns 403 for a non-admin member", async () => {
		mockSessionUser({ ...member });

		const res = await adminRequest("/api/admin/calendar", "POST", {
			title: "X",
			day: 15,
			month: 3,
		});

		expect(res.status).toBe(403);
		expect(mockCreate).not.toHaveBeenCalled();
	});
});

describe("PATCH /api/admin/calendar/:id", () => {
	it("updates the event and returns it", async () => {
		const updated = { ...event, title: "Nowe imieniny", day: 20, month: 6 };
		mockUpdate.mockResolvedValue(updated);

		const res = await adminRequest("/api/admin/calendar/e1", "PATCH", {
			title: "Nowe imieniny",
			day: 20,
			month: 6,
		});

		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: { id: string; title: string } };
		expect(body.data.title).toBe("Nowe imieniny");
		expect(mockUpdate).toHaveBeenCalledWith(
			"e1",
			expect.objectContaining({ title: "Nowe imieniny", day: 20, month: 6 }),
		);
	});

	it("returns 404 { error } when the event does not exist", async () => {
		mockUpdate.mockResolvedValue(null);

		const res = await adminRequest("/api/admin/calendar/missing", "PATCH", { title: "X" });

		expect(res.status).toBe(404);
		expect(await errorBody(res)).toEqual({ error: "Nie znaleziono wydarzenia" });
	});

	it("returns 400 when day is out of range", async () => {
		const res = await adminRequest("/api/admin/calendar/e1", "PATCH", { day: 32 });

		expect(res.status).toBe(400);
		expect(mockUpdate).not.toHaveBeenCalled();
	});

	it("returns 403 for a non-admin member", async () => {
		mockSessionUser({ ...member });

		const res = await adminRequest("/api/admin/calendar/e1", "PATCH", { title: "X" });

		expect(res.status).toBe(403);
		expect(mockUpdate).not.toHaveBeenCalled();
	});
});

describe("DELETE /api/admin/calendar/:id", () => {
	it("deletes the event", async () => {
		mockDelete.mockResolvedValue(event);

		const res = await adminRequest("/api/admin/calendar/e1", "DELETE");

		expect(res.status).toBe(200);
		expect(mockDelete).toHaveBeenCalledWith("e1");
		const body = (await res.json()) as { data: { id: string; deleted: boolean } };
		expect(body.data).toEqual({ id: "e1", deleted: true });
	});

	it("returns 404 { error } when the event does not exist", async () => {
		mockDelete.mockResolvedValue(null);

		const res = await adminRequest("/api/admin/calendar/missing", "DELETE");

		expect(res.status).toBe(404);
		expect(await errorBody(res)).toEqual({ error: "Nie znaleziono wydarzenia" });
	});

	it("returns 403 for a non-admin member", async () => {
		mockSessionUser({ ...member });

		const res = await adminRequest("/api/admin/calendar/e1", "DELETE");

		expect(res.status).toBe(403);
		expect(mockDelete).not.toHaveBeenCalled();
	});
});
