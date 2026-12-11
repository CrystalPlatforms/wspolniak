// SPDX-License-Identifier: AGPL-3.0-or-later
// Orkiestrator crona kalendarza. Handler `scheduled` w wejściu Workera woła
// runCalendarJob; cała logika "znajdź wydarzenia na dziś/za tydzień → post od admina"
// żyje tutaj. Czysty kompozytor tekstu jest eksportowany osobno (testowalny).

import { notifyNewPost } from "@/core/notify";
import {
	type CalendarEvent,
	claimReminder,
	findEventsByDayMonth,
	type ReminderType,
	releaseReminder,
} from "@/db/calendar";
import { getActiveAdmin } from "@/db/identity";
import { createPost } from "@/db/posts";
import { deleteExpiredSessions } from "@/db/sessions";
import { addDaysPoland, polandCalendarDate, polandFiredFor } from "./timezone";

interface CalendarEventText {
	title: string;
	description: string | null;
}

/** Dokleja opis akapitem pod nagłówek, gdy występuje. Bez emoji (konwencja kalendarza). */
function composeReminderText(header: string, event: CalendarEventText): string {
	return event.description ? `${header}\n\n${event.description}` : header;
}

/** Tekst posta D-0. */
export function composeOnDayText(event: CalendarEventText): string {
	return composeReminderText(`Dzisiaj: ${event.title}`, event);
}

/** Tekst posta D-7. */
export function composeWeekBeforeText(event: CalendarEventText): string {
	return composeReminderText(`Za tydzień: ${event.title}`, event);
}

/**
 * Przetwarza jeden koszyk przypomnień: dla każdego wydarzenia atomowo zgłasza
 * roszczenie (claimReminder) i — gdy się uda — tworzy post od admina, a po jego
 * utworzeniu odpala (jeśli podano) powiadomienie push. Błędy per wydarzenie
 * izolowane (awaria jednego nie przerywa pozostałych). Po awarii roszczenie
 * jest zdejmowane: przypomnienie nie może utrwalić się jako "wysłane", gdy
 * post nie powstał — kolejny bieg ponowi próbę.
 */
async function processBasket(
	events: CalendarEvent[],
	type: ReminderType,
	compose: (event: CalendarEventText) => string,
	adminId: string,
	firedFor: Date,
	notify?: (postId: string) => void,
): Promise<void> {
	for (const evt of events) {
		try {
			const claimedRow = await claimReminder(evt.id, type, firedFor);
			if (!claimedRow) continue;
			const { post } = await createPost({ authorId: adminId, description: compose(evt) });
			notify?.(post.id);
		} catch (error) {
			// biome-ignore lint/suspicious/noConsole: bez tego przypomnienie znika bez śladu w logach crona
			console.error("[calendar] reminder failed, claim released for retry", evt.id, type, error);
			await releaseReminder(evt.id, type, firedFor);
		}
	}
}

/**
 * Higiena rejestru sesji (#263) — doklejka na końcu dziennego joba. Awaria
 * sprzątania jest logowana, ale nigdy nie wywraca pracy kalendarza ani joba.
 */
async function cleanupExpiredSessions(now: Date): Promise<void> {
	try {
		const removed = await deleteExpiredSessions(now);
		if (removed > 0) {
			// biome-ignore lint/suspicious/noConsole: ślad sprzątania w logach crona
			console.log(`[calendar] session cleanup removed ${removed} record(s)`);
		}
	} catch (error) {
		// biome-ignore lint/suspicious/noConsole: awaria higieny nie może zabrać logów crona
		console.error("[calendar] session cleanup failed", error);
	}
}

/**
 * Bieg crona kalendarza + doklejka sprzątania sesji (#263). Dla bieżącej daty w
 * strefie Europe/Warsaw przetwarza dwa koszyki: D-0 ("Dzisiaj") oraz D-7 ("Za
 * tydzień" — dziś + 7 dni, z przełomem roku). Brak aktywnego admina → pominięcie
 * przypomnień bez awarii (sprzątanie sesji i tak biegnie). Gdy przekazano env+ctx,
 * po utworzeniu każdego posta odpalany jest push do rodziny w tle (waitUntil) —
 * admin jako autor nie dostaje powiadomienia o własnym poście, a bez VAPID w env
 * push jest pomijany.
 *
 * Sprzątanie biegnie zawsze (także gdy przypomnienia rzucą): błąd higieny jest
 * logowany, ale nie przerywa joba ani nie zakrywa błędu kalendarza.
 *
 * @param now chwila UTC; wstrzykiwana dla testów (domyślnie teraz).
 * @param env powiązania Workera (VAPID itd.); bez env push jest pomijany.
 * @param ctx kontekst wykonania; `waitUntil` utrzymuje push po powrocie crona.
 */
export async function runCalendarJob(
	now: Date = new Date(),
	env?: Env,
	ctx?: ExecutionContext,
): Promise<void> {
	try {
		await runCalendarReminders(now, env, ctx);
	} finally {
		await cleanupExpiredSessions(now);
	}
}

/** Praca kalendarzowa: dwa koszyki przypomnień D-0 i D-7 od aktywnego admina. */
async function runCalendarReminders(now: Date, env?: Env, ctx?: ExecutionContext): Promise<void> {
	const date = polandCalendarDate(now);
	const firedFor = polandFiredFor(now);

	const adminUser = await getActiveAdmin();
	if (!adminUser) return;

	const notify =
		env && ctx
			? (postId: string) =>
					ctx.waitUntil(
						notifyNewPost(env, {
							postId,
							authorId: adminUser.id,
							authorName: adminUser.name,
						}),
					)
			: undefined;

	const todayEvents = await findEventsByDayMonth(date.day, date.month);
	await processBasket(todayEvents, "on_day", composeOnDayText, adminUser.id, firedFor, notify);

	const weekAhead = addDaysPoland(date, 7);
	const weekEvents = await findEventsByDayMonth(weekAhead.day, weekAhead.month);
	await processBasket(
		weekEvents,
		"week_before",
		composeWeekBeforeText,
		adminUser.id,
		firedFor,
		notify,
	);
}
