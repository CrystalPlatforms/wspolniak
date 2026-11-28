// SPDX-License-Identifier: AGPL-3.0-or-later
import { setCookie } from "hono/cookie";
import { hashToken } from "@/db/identity/crypto";
import { findUserByTokenHash } from "@/db/identity/queries";
import {
	createSessionCookie,
	SESSION_COOKIE_NAME,
	sessionCookieOptions,
} from "@/db/identity/session";
import { createHono } from "@/hono/factory";

const authRoute = createHono();

authRoute.get("/:token", async (c) => {
	const user = await findUserByTokenHash(await hashToken(c.req.param("token")));

	if (!user) {
		return c.redirect("/auth/error");
	}

	const cookie = await createSessionCookie(user, c.env.SESSION_SECRET);

	const isSecure = new URL(c.req.url).protocol === "https:";

	setCookie(c, SESSION_COOKIE_NAME, cookie, sessionCookieOptions(isSecure));

	return c.redirect("/app");
});

export default authRoute;
