// SPDX-License-Identifier: AGPL-3.0-or-later
import type { InferSelectModel } from "drizzle-orm";
import { and, asc, eq } from "drizzle-orm";
import { firstRow, requireRow } from "@/db/rows";
import { getDb } from "@/db/setup";
import type { CreateCalendarEventRequest, UpdateCalendarEventRequest } from "./schema";
import { calendarEvents, calendarReminderLog } from "./table";

export type CalendarEvent = InferSelectModel<typeof calendarEvents>;
type CalendarReminderLog = InferSelectModel<typeof calendarReminderLog>;

/** Typ przypomnienia. "on_day" = D-0 (Dzisiaj), "week_before" = D-7 (Za tydzień). */
export type ReminderType = "on_day" | "week_before";

export async function createCalendarEvent(
	input: CreateCalendarEventRequest,
): Promise<CalendarEvent> {
	const rows = await getDb()
		.insert(calendarEvents)
		.values({
			id: crypto.randomUUID(),
			title: input.title,
			description: input.description,
			day: input.day,
			month: input.month,
		})
		.returning();

	return requireRow(rows, "createCalendarEvent");
}

export async function listCalendarEvents(): Promise<CalendarEvent[]> {
	return getDb()
		.select()
		.from(calendarEvents)
		.orderBy(asc(calendarEvents.month), asc(calendarEvents.day));
}

export async function findEventsByDayMonth(day: number, month: number): Promise<CalendarEvent[]> {
	return getDb()
		.select()
		.from(calendarEvents)
		.where(and(eq(calendarEvents.day, day), eq(calendarEvents.month, month)));
}

export async function updateCalendarEvent(
	id: string,
	patch: UpdateCalendarEventRequest,
): Promise<CalendarEvent | null> {
	const rows = await getDb()
		.update(calendarEvents)
		.set({ ...patch, updatedAt: new Date() })
		.where(eq(calendarEvents.id, id))
		.returning();

	return firstRow(rows);
}

export async function deleteCalendarEvent(id: string): Promise<CalendarEvent | null> {
	const db = getDb();
	// Explicit cascade: clear reminder_log rows before removing the event so future
	// reminders for a deleted event never fire (DB-level FK cascade is not enforced —
	// see plans/calendar-v1.md F2). Safe to run even when no log rows exist.
	await db.delete(calendarReminderLog).where(eq(calendarReminderLog.eventId, id));
	const rows = await db.delete(calendarEvents).where(eq(calendarEvents.id, id)).returning();

	return firstRow(rows);
}

/**
 * Atomowo zgłasza roszczenie do wysłania przypomnienia (event, type, firedFor).
 * INSERT … ON CONFLICT DO NOTHING RETURNING na UNIQUE(event_id, type, fired_for):
 * pierwszy bieg danego dnia → wiersz (roszczenie przyznane), kolejny → null.
 * Zamek zakładany ZANIM powstanie post, więc przerwany bieg nie dubluje posta.
 */
export async function claimReminder(
	eventId: string,
	type: ReminderType,
	firedFor: Date,
): Promise<CalendarReminderLog | null> {
	const rows = await getDb()
		.insert(calendarReminderLog)
		.values({ id: crypto.randomUUID(), eventId, type, firedFor })
		.onConflictDoNothing()
		.returning();

	return firstRow(rows);
}

/**
 * Zdejmuje roszczenie — po awarii tworzenia posta przypomnienie nie może
 * zostać utrwalone jako "wysłane" (kolejny bieg crona / trigger ręczny ponowi).
 */
export async function releaseReminder(
	eventId: string,
	type: ReminderType,
	firedFor: Date,
): Promise<void> {
	await getDb()
		.delete(calendarReminderLog)
		.where(
			and(
				eq(calendarReminderLog.eventId, eventId),
				eq(calendarReminderLog.type, type),
				eq(calendarReminderLog.firedFor, firedFor),
			),
		);
}
