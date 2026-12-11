// SPDX-License-Identifier: AGPL-3.0-or-later
import type { InferSelectModel } from "drizzle-orm";
import { and, eq, getTableColumns, isNull, ne } from "drizzle-orm";
import { users } from "@/db/identity/table";
import { requireRow } from "@/db/rows";
import { getDb } from "@/db/setup";
import { pushSubscriptions } from "./table";

export type PushSubscription = InferSelectModel<typeof pushSubscriptions>;

/**
 * Jedna subskrypcja na użytkownika: przed zapisem znikają wiersze z innymi endpointami
 * (iOS rotuje endpoint po reinstalacji PWA / wyczyszczeniu danych Safari). Bez tego
 * fan-out leci na martwe endpointy, żywe urządzenie nic nie dostaje, a logi CF wyglądają
 * czysto. Ten sam endpoint zapisany ponownie = update kluczy i właściciela.
 */
export async function saveSubscription(input: {
	userId: string;
	endpoint: string;
	p256dh: string;
	auth: string;
	/** Numer sesji żądania (#264) — dowiązanie subskrypcji do urządzenia. */
	sessionId?: string | null;
}): Promise<PushSubscription> {
	const db = getDb();
	await db
		.delete(pushSubscriptions)
		.where(
			and(
				eq(pushSubscriptions.userId, input.userId),
				ne(pushSubscriptions.endpoint, input.endpoint),
			),
		);

	const rows = await db
		.insert(pushSubscriptions)
		.values({ id: crypto.randomUUID(), ...input })
		.onConflictDoUpdate({
			target: pushSubscriptions.endpoint,
			set: {
				userId: input.userId,
				p256dh: input.p256dh,
				auth: input.auth,
				sessionId: input.sessionId ?? null,
			},
		})
		.returning();

	return requireRow(rows, "saveSubscription");
}

export async function deleteSubscriptionByEndpoint(endpoint: string): Promise<boolean> {
	const rows = await getDb()
		.delete(pushSubscriptions)
		.where(eq(pushSubscriptions.endpoint, endpoint))
		.returning({ id: pushSubscriptions.id });

	return rows.length > 0;
}

/**
 * Subskrypcje wyłącznie czynnych członków — usunięci użytkownicy zostawiają wiersze
 * w tabeli, a ich urządzenia nie mogą dalej dostawać pushy (ani fan-out, ani celowanych).
 * Wybór jawnie po kolumnach subskrypcji: join nie dokleja kolumn users do wiersza.
 */
function subscriptionsOfActiveUsers() {
	return getDb()
		.select(getTableColumns(pushSubscriptions))
		.from(pushSubscriptions)
		.innerJoin(users, eq(pushSubscriptions.userId, users.id));
}

const activeUser = isNull(users.deletedAt);

/** Subskrypcje wszystkich czynnych członków poza `excludeUserId` (fan-out o nowym poście). */
export async function getActiveSubscriptions(excludeUserId: string): Promise<PushSubscription[]> {
	return subscriptionsOfActiveUsers().where(
		and(ne(pushSubscriptions.userId, excludeUserId), activeUser),
	);
}

/** Subskrypcje jednego członka (push o komentarzu pod jego postem, wzmianka o nim). */
export async function getSubscriptionsByUserId(userId: string): Promise<PushSubscription[]> {
	return subscriptionsOfActiveUsers().where(and(eq(pushSubscriptions.userId, userId), activeUser));
}
