// SPDX-License-Identifier: AGPL-3.0-or-later
import { deleteCookie } from "hono/cookie";
import { SESSION_COOKIE_NAME, sessionCookieOptions } from "@/db/identity/session";
import { createHono } from "@/hono/factory";

/** Wylogowanie: sesja to httpOnly cookie, więc kasowanie wymaga serwera.
 *  Ustawienia → „Wyloguj się" woła ten endpoint i wraca na stronę główną. */
const logoutEndpoint = createHono();

logoutEndpoint.post("/", (c) => {
	// Przy kasowaniu `secure` nie ma znaczenia — cookie dopasowują nazwa, domena i ścieżka.
	deleteCookie(c, SESSION_COOKIE_NAME, sessionCookieOptions(false));
	return c.json({ data: { ok: true } });
});

export default logoutEndpoint;
