// SPDX-License-Identifier: AGPL-3.0-or-later
import {
	createCalendarEvent,
	createCalendarEventSchema,
	deleteCalendarEvent,
	updateCalendarEvent,
	updateCalendarEventSchema,
} from "@/db/calendar";
import { createAuthedApi } from "@/hono/factory";
import { orNotFound, parseJson } from "@/hono/http";
import { adminMiddleware } from "@/hono/middleware/admin";

const calendarEndpoint = createAuthedApi();

calendarEndpoint.use("*", adminMiddleware());

calendarEndpoint.post("/", async (c) => {
	const data = await parseJson(c, createCalendarEventSchema, { firstIssue: true });
	const created = await createCalendarEvent(data);
	return c.json({ data: created }, 201);
});

calendarEndpoint.patch("/:id", async (c) => {
	const data = await parseJson(c, updateCalendarEventSchema, { firstIssue: true });
	const updated = await orNotFound(
		updateCalendarEvent(c.req.param("id"), data),
		"Nie znaleziono wydarzenia",
	);
	return c.json({ data: updated });
});

calendarEndpoint.delete("/:id", async (c) => {
	const deleted = await orNotFound(
		deleteCalendarEvent(c.req.param("id")),
		"Nie znaleziono wydarzenia",
	);
	return c.json({ data: { id: deleted.id, deleted: true } });
});

export default calendarEndpoint;
