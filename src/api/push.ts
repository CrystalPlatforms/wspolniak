// SPDX-License-Identifier: AGPL-3.0-or-later
import { api } from "@/api/client";
import type { SubscribeRequest } from "@/db/push-subscriptions/schema";

const PUSH_URL = "/api/app/push";

/** Klucz VAPID aplikacji; null = odpowiedź bez klucza. */
export async function fetchVapidKey(): Promise<string | null> {
	const json = await api.get<{ data?: { publicKey?: string } }>(`${PUSH_URL}/vapid-key`);
	return json.data?.publicKey ?? null;
}

/** Zapisuje subskrypcję push — endpoint i klucze z `subscription.toJSON()`. */
export async function savePushSubscription(subscription: PushSubscription): Promise<void> {
	const { endpoint, keys } = subscription.toJSON();
	const p256dh = keys?.p256dh;
	const auth = keys?.auth;
	if (!endpoint || !p256dh || !auth) {
		throw new TypeError("Push subscription JSON is incomplete");
	}
	const body: SubscribeRequest = { endpoint, keys: { p256dh, auth } };
	await api.post(`${PUSH_URL}/subscribe`, body);
}
