// SPDX-License-Identifier: AGPL-3.0-or-later
import { getCookie } from "@tanstack/react-start/server";
import { resolveSessionUser, SESSION_COOKIE_NAME, type SessionPayload } from "@/db/identity";

/**
 * Sesja po stronie server function (ten sam cookie co API Hono). Server function
 * ładują ten moduł dynamicznie, w handlerze — ich stub w bundle klienta nie może
 * ciągnąć kodu bazy (egzekwuje bundle-hygiene.test.ts).
 */
export function getSessionUser(secret: string): Promise<SessionPayload | null> {
	return resolveSessionUser(getCookie(SESSION_COOKIE_NAME), secret);
}
