// SPDX-License-Identifier: AGPL-3.0-or-later
import { getCookie, getRequest } from "@tanstack/react-start/server";
import { resolveSessionUser, SESSION_COOKIE_NAME, type SessionPayload } from "@/db/identity";

/**
 * Sesja po stronie server function (ten sam cookie co API Hono). Server function
 * ładują ten moduł dynamicznie, w handlerze — ich stub w bundle klienta nie może
 * ciągnąć kodu bazy (egzekwuje bundle-hygiene.test.ts).
 * getRequest() daje nagłówki żądania — User-Agent potrzebny adopcji legacy cookies (#258);
 * działa tylko w kontekście żądania, server functions i tak w nim działają.
 */
export function getSessionUser(secret: string): Promise<SessionPayload | null> {
	return resolveSessionUser(
		getCookie(SESSION_COOKIE_NAME),
		secret,
		getRequest().headers.get("user-agent"),
	);
}
