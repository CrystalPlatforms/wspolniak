// SPDX-License-Identifier: AGPL-3.0-or-later
import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { resolveSessionUser } from "@/db/identity/queries";
import { SESSION_COOKIE_NAME } from "@/db/identity/session";
import type { AuthedEnv } from "@/hono/factory";

/** 401 z JSON-em dla żądań bez ważnej sesji aktywnej konta. */
export function authMiddleware() {
	return createMiddleware<AuthedEnv>(async (c, next) => {
		const user = await resolveSessionUser(getCookie(c, SESSION_COOKIE_NAME), c.env.SESSION_SECRET);
		if (!user) {
			return c.json({ error: "Unauthorized" }, 401);
		}
		c.set("user", user);
		await next();
	});
}
