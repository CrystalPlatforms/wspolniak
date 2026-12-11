// SPDX-License-Identifier: AGPL-3.0-or-later
import type { InferSelectModel } from "drizzle-orm";
import { and, desc, eq, gt, isNotNull, isNull, lt, or } from "drizzle-orm";
import { firstRow, requireRow } from "@/db/rows";
import { getDb } from "@/db/setup";
import {
	SESSION_ACTIVITY_THROTTLE_MS,
	SESSION_INACTIVITY_DAYS,
	SESSION_MAX_AGE_DAYS,
} from "./schema";
import { sessions } from "./table";

export type Session = InferSelectModel<typeof sessions>;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Czy rekord nadaje jeszcze dostępu: nieodwołany i nieprzedawniony (365 dni od utworzenia albo 60 dni bez aktywności — cokolwiek pierwsze). */
function isLive(session: Session, now: Date): boolean {
	if (session.revokedAt) return false;
	const maxAgeCutoff = session.createdAt.getTime() + SESSION_MAX_AGE_DAYS * DAY_MS;
	const inactivityCutoff = session.lastActiveAt.getTime() + SESSION_INACTIVITY_DAYS * DAY_MS;
	return now.getTime() < maxAgeCutoff && now.getTime() < inactivityCutoff;
}

export interface CreateSessionInput {
	userId: string;
	deviceLabel: string;
	/** Moment logowania — jawny przy adopcji legacy ciasteczka (iat z JWT), domyślnie „teraz". */
	createdAt?: Date;
	lastActiveAt?: Date;
}

/** Rejestracja nowej sesji przy logowaniu; numer trafia do ciasteczka. */
export async function createSession(input: CreateSessionInput): Promise<Session> {
	const rows = await getDb()
		.insert(sessions)
		.values({ id: crypto.randomUUID(), ...input })
		.returning();

	return requireRow(rows, "createSession");
}

/** Rekord sesji z numeru w ciasteczku; null = nie istnieje, odwołany albo przedawniony (odmowa). */
export async function findActiveSession(id: string, now: Date): Promise<Session | null> {
	const rows = await getDb().select().from(sessions).where(eq(sessions.id, id)).limit(1);
	const session = firstRow(rows);
	return session && isLive(session, now) ? session : null;
}

/**
 * Legacy ciasteczko bez numeru sesji: rekord szukany po parze (userId, iat z JWT).
 * Brak rekordu → adopcja (nowy rekord z etykietą urządzenia i czasami z logowania —
 * nikt nie musi się przelogować). Nagrobek albo rekord wygasły → null: odmowa bez
 * wskrzeszenia, kolejne żądania tym ciasteczkiem niczego nie utworzą.
 */
export async function findOrAdoptSession(
	userId: string,
	loginAt: Date,
	deviceLabel: string,
	now: Date,
): Promise<Session | null> {
	const rows = await getDb()
		.select()
		.from(sessions)
		.where(and(eq(sessions.userId, userId), eq(sessions.createdAt, loginAt)))
		.orderBy(desc(sessions.id))
		.limit(1);
	const found = firstRow(rows);
	if (found) return isLive(found, now) ? found : null;

	return createSession({ userId, deviceLabel, createdAt: loginAt, lastActiveAt: loginAt });
}

/** Aktualizuje lastActiveAt najwyżej raz na interwał throttle (warunek w WHERE — atomowo). true = zapisano. */
export async function touchSession(id: string, now: Date): Promise<boolean> {
	const throttleCutoff = new Date(now.getTime() - SESSION_ACTIVITY_THROTTLE_MS);
	const rows = await getDb()
		.update(sessions)
		.set({ lastActiveAt: now })
		.where(and(eq(sessions.id, id), lt(sessions.lastActiveAt, throttleCutoff)))
		.returning({ id: sessions.id });
	return rows.length > 0;
}

/** Aktywne (nieodwołane, nieprzedawnione) sesje użytkownika, najświeższa aktywność najpierw. */
export async function listActiveSessions(userId: string, now: Date): Promise<Session[]> {
	return getDb()
		.select()
		.from(sessions)
		.where(
			and(
				eq(sessions.userId, userId),
				isNull(sessions.revokedAt),
				gt(sessions.lastActiveAt, new Date(now.getTime() - SESSION_INACTIVITY_DAYS * DAY_MS)),
				gt(sessions.createdAt, new Date(now.getTime() - SESSION_MAX_AGE_DAYS * DAY_MS)),
			),
		)
		.orderBy(desc(sessions.lastActiveAt), desc(sessions.id));
}

/**
 * Odwołanie (nagrobek) sesji należącej do `userId`. null = nieistniejąca, cudza
 * albo już odwołana — caller zamienia na 404.
 */
export async function revokeSession(
	id: string,
	userId: string,
	now: Date,
): Promise<Session | null> {
	const rows = await getDb()
		.update(sessions)
		.set({ revokedAt: now })
		.where(and(eq(sessions.id, id), eq(sessions.userId, userId), isNull(sessions.revokedAt)))
		.returning();

	return firstRow(rows);
}

/** Odwołanie wszystkich aktywnych sesji użytkownika jednym aktem; zwraca numery odwołanych (idempotentne). */
export async function revokeAllActiveSessions(userId: string, now: Date): Promise<string[]> {
	const rows = await getDb()
		.update(sessions)
		.set({ revokedAt: now })
		.where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)))
		.returning({ id: sessions.id });
	return rows.map((row) => row.id);
}

/**
 * Higiena rejestru (#263): usuwa rekordy, które nie mogą już niczego chronić —
 * wygasłe (365 dni od logowania albo 60 dni bez aktywności, te same progi co
 * `isLive`) oraz nagrobki starsze niż maksymalny TTL ciasteczka (365 dni od
 * odwołania — żadne ciasteczko o tym wieku nie jest już ważne). Aktywne sesje
 * nietknięte. Zwraca liczbę usuniętych.
 */
export async function deleteExpiredSessions(now: Date): Promise<number> {
	const rows = await getDb()
		.delete(sessions)
		.where(
			or(
				and(
					isNull(sessions.revokedAt),
					or(
						lt(sessions.createdAt, new Date(now.getTime() - SESSION_MAX_AGE_DAYS * DAY_MS)),
						lt(sessions.lastActiveAt, new Date(now.getTime() - SESSION_INACTIVITY_DAYS * DAY_MS)),
					),
				),
				and(
					isNotNull(sessions.revokedAt),
					lt(sessions.revokedAt, new Date(now.getTime() - SESSION_MAX_AGE_DAYS * DAY_MS)),
				),
			),
		)
		.returning({ id: sessions.id });
	return rows.length;
}
