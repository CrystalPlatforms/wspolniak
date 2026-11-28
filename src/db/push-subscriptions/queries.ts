// SPDX-License-Identifier: AGPL-3.0-or-later
import type { InferSelectModel } from "drizzle-orm";
import { and, eq, getTableColumns, isNull, ne } from "drizzle-orm";
import { users } from "@/db/identity/table";
import { getDb } from "@/db/setup";
import { pushSubscriptions } from "./table";

export type PushSubscription = InferSelectModel<typeof pushSubscriptions>;

export async function saveSubscription(input: {
	userId: string;
	endpoint: string;
	p256dh: string;
	auth: string;
}): Promise<PushSubscription> {
	// One subscription per user: drop any rows pointing at stale endpoints
	// (iOS rotates endpoints after PWA reinstall / Safari data clear). Without
	// this, push fans out to dead endpoints, the live device receives nothing,
	// and CF logs look clean. See docs/push-debugging.md.
	await getDb()
		.delete(pushSubscriptions)
		.where(
			and(
				eq(pushSubscriptions.userId, input.userId),
				ne(pushSubscriptions.endpoint, input.endpoint),
			),
		);

	const rows = await getDb()
		.insert(pushSubscriptions)
		.values({ id: crypto.randomUUID(), ...input })
		.onConflictDoUpdate({
			target: pushSubscriptions.endpoint,
			set: { userId: input.userId, p256dh: input.p256dh, auth: input.auth },
		})
		.returning();

	const row = rows[0];
	if (!row) throw new Error("saveSubscription: insert returned no rows");
	return row;
}

export async function deleteSubscriptionByEndpoint(endpoint: string): Promise<boolean> {
	const rows = await getDb()
		.delete(pushSubscriptions)
		.where(eq(pushSubscriptions.endpoint, endpoint))
		.returning({ id: pushSubscriptions.id });

	return rows.length > 0;
}

/** Subskrypcje czynnych członków poza `excludeUserId` — usunięci użytkownicy zostawiają
 * wiersze w tabeli, a ich urządzenia nie mogą dalej dostawać pushy. */
export async function getActiveSubscriptions(excludeUserId: string): Promise<PushSubscription[]> {
	return getDb()
		.select(getTableColumns(pushSubscriptions))
		.from(pushSubscriptions)
		.innerJoin(users, eq(pushSubscriptions.userId, users.id))
		.where(and(ne(pushSubscriptions.userId, excludeUserId), isNull(users.deletedAt)));
}

export async function getSubscriptionsByUserId(userId: string): Promise<PushSubscription[]> {
	return getDb().select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
}
