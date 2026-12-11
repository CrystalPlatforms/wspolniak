// SPDX-License-Identifier: AGPL-3.0-or-later
import { setCookie } from "hono/cookie";
import {
	createSessionCookie,
	findUserByTokenHash,
	SESSION_COOKIE_NAME,
	sessionCookieOptions,
} from "@/db/identity";
import { createSession } from "@/db/sessions";
import { createHono } from "@/hono/factory";
import { sha256Hex } from "@/lib/crypto";
import { deviceLabelFromUserAgent } from "@/lib/device-label";

const authRoute = createHono();

authRoute.get("/:token", async (c) => {
	const user = await findUserByTokenHash(await sha256Hex(c.req.param("token")));

	if (!user) {
		return c.redirect("/auth/error");
	}

	// Rejestr sesji (#258): każde logowanie zostawia rekord, a ciasteczko wskazuje na niego.
	const session = await createSession({
		userId: user.id,
		deviceLabel: deviceLabelFromUserAgent(c.req.header("User-Agent")),
	});
	const cookie = await createSessionCookie(user, c.env.SESSION_SECRET, session.id);

	const isSecure = new URL(c.req.url).protocol === "https:";

	setCookie(c, SESSION_COOKIE_NAME, cookie, sessionCookieOptions(isSecure));

	return c.redirect("/app");
});

export default authRoute;
