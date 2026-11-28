// SPDX-License-Identifier: AGPL-3.0-or-later
import type { Context } from "hono";
import { Hono } from "hono";
import { AppError } from "@/core/errors";
import type { SessionPayload } from "@/db/identity/session";
import { authMiddleware } from "@/hono/middleware/auth";

export type AppEnv = { Bindings: Env; Variables: { user?: SessionPayload } };
export type AuthedEnv = { Bindings: Env; Variables: { user: SessionPayload } };

/** `AppError` wychodzi jako `{ error, details? }` z jego statusem; inne błędy jak w Hono — 500. */
function handleError(error: Error, c: Context): Response {
	if (error instanceof AppError) {
		const { details } = error;
		return c.json(
			{ error: error.message, ...(details === undefined ? {} : { details }) },
			error.status,
		);
	}
	// biome-ignore lint/suspicious/noConsole: błąd bez obsługi musi być widoczny w `wrangler tail`
	console.error("[api] unhandled error", error);
	return c.text("Internal Server Error", 500);
}

/** Endpoint publiczny — bez sesji, `c.get("user")` może być undefined. */
export function createHono(): Hono<AppEnv> {
	return new Hono<AppEnv>().onError(handleError);
}

/** Endpoint za sesją — `authMiddleware` pilnuje każdej trasy zarejestrowanej po nim. */
export function createAuthedApi(): Hono<AuthedEnv> {
	const api = new Hono<AuthedEnv>().onError(handleError);
	api.use("*", authMiddleware());
	return api;
}

export function getOrigin(c: Context): string {
	if (c.env?.APP_URL) return c.env.APP_URL;
	const proto = c.req.header("x-forwarded-proto") ?? new URL(c.req.url).protocol.replace(":", "");
	const host = c.req.header("x-forwarded-host") ?? c.req.header("host") ?? new URL(c.req.url).host;
	return `${proto}://${host}`;
}
