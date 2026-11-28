// SPDX-License-Identifier: AGPL-3.0-or-later
import { api } from "@/api/client";
import type {
	CalendarEvent,
	CreateCalendarEventRequest,
	UpdateCalendarEventRequest,
} from "@/db/calendar";

export const calendarKeys = {
	events: ["app", "calendar"] as const,
};

/** Pola wydarzenia, których używa klient — bez znaczników czasu z wiersza bazy. */
export type CalendarEventDTO = Pick<
	CalendarEvent,
	"id" | "title" | "description" | "day" | "month"
>;

const EVENTS_URL = "/api/admin/calendar";
const eventUrl = (id: string) => `${EVENTS_URL}/${id}`;

export async function fetchCalendarEvents(): Promise<CalendarEventDTO[]> {
	const json = await api.get<{ data: CalendarEventDTO[] }>("/api/app/calendar");
	return json.data;
}

export async function createCalendarEvent(
	input: CreateCalendarEventRequest,
): Promise<CalendarEventDTO> {
	const json = await api.post<{ data: CalendarEventDTO }>(EVENTS_URL, input);
	return json.data;
}

export async function updateCalendarEvent(
	id: string,
	input: UpdateCalendarEventRequest,
): Promise<CalendarEventDTO> {
	const json = await api.patch<{ data: CalendarEventDTO }>(eventUrl(id), input);
	return json.data;
}

export async function deleteCalendarEvent(id: string): Promise<void> {
	await api.delete(eventUrl(id));
}
