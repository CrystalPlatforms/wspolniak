// SPDX-License-Identifier: AGPL-3.0-or-later
import { setCookie } from "hono/cookie";
import {
	createSessionCookie,
	findUserByTokenHash,
	SESSION_COOKIE_NAME,
	sessionCookieOptions,
} from "@/db/identity";
import { createHono } from "@/hono/factory";
import { sha256Hex } from "@/lib/crypto";

const authRoute = createHono();

authRoute.get("/:token", async (c) => {
	const user = await findUserByTokenHash(await sha256Hex(c.req.param("token")));

	if (!user) {
		return c.redirect("/auth/error");
	}

	const cookie = await createSessionCookie(user, c.env.SESSION_SECRET);

	const isSecure = new URL(c.req.url).protocol === "https:";

	setCookie(c, SESSION_COOKIE_NAME, cookie, sessionCookieOptions(isSecure));

	return c.redirect("/app");
});

export default authRoute;
