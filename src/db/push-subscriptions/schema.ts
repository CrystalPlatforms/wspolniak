// SPDX-License-Identifier: AGPL-3.0-or-later
import { z } from "zod";

/** Body `POST /push/subscribe` — subskrypcja przeglądarki z kluczami szyfrowania aes128gcm. */
export const subscribeSchema = z.object({
	endpoint: z.string().url(),
	keys: z.object({
		p256dh: z.string().min(1),
		auth: z.string().min(1),
	}),
});

export type SubscribeRequest = z.infer<typeof subscribeSchema>;

/** Body `DELETE /push/subscribe`. */
export const unsubscribeSchema = z.object({
	endpoint: z.string().url(),
});
