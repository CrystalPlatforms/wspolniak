// SPDX-License-Identifier: AGPL-3.0-or-later
import { deleteSubscriptionByEndpoint, saveSubscription } from "@/db/push-subscriptions/queries";
import { subscribeSchema, unsubscribeSchema } from "@/db/push-subscriptions/schema";
import { createAuthedApi, createHono } from "@/hono/factory";
import { parseJson } from "@/hono/http";

const subscriptions = createAuthedApi();

subscriptions.post("/subscribe", async (c) => {
	const user = c.get("user");
	const { endpoint, keys } = await parseJson(c, subscribeSchema);

	const subscription = await saveSubscription({
		userId: user.userId,
		endpoint,
		p256dh: keys.p256dh,
		auth: keys.auth,
	});

	return c.json({ data: subscription }, 201);
});

subscriptions.delete("/subscribe", async (c) => {
	const { endpoint } = await parseJson(c, unsubscribeSchema);

	await deleteSubscriptionByEndpoint(endpoint);
	return c.json({ data: { ok: true } });
});

// Publiczny klucz VAPID — klient podaje go do `pushManager.subscribe`, więc ta
// trasa jest dostępna bez sesji.
const pushEndpoint = createHono();

pushEndpoint.get("/vapid-key", (c) => {
	const key = c.env.VAPID_PUBLIC_KEY;
	if (!key) {
		return c.json({ error: "Push not configured" }, 503);
	}
	return c.json({ data: { publicKey: key } });
});

pushEndpoint.route("/", subscriptions);

export default pushEndpoint;
