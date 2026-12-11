// SPDX-License-Identifier: AGPL-3.0-or-later
import { AppError } from "@/core/errors";
import { notifySessionsRevoked } from "@/core/notify";
import { listActiveSessions, revokeSession } from "@/db/sessions";
import { createAuthedApi } from "@/hono/factory";
import { orNotFound } from "@/hono/http";

const sessionsEndpoint = createAuthedApi();

/** Lista aktywnych sesji członka, najświeższa aktywność najpierw; `current` = sesja tego żądania. */
sessionsEndpoint.get("/", async (c) => {
	const user = c.get("user");
	const rows = await listActiveSessions(user.userId, new Date());
	return c.json({
		data: rows.map((s) => ({
			id: s.id,
			deviceLabel: s.deviceLabel,
			lastActiveAt: s.lastActiveAt.toISOString(),
			current: s.id === user.sessionId,
		})),
	});
});

/** Odwołanie pojedynczej własnej sesji (zgubiony telefon). Bieżącej odwołać nie można. */
sessionsEndpoint.delete("/:id", async (c) => {
	const user = c.get("user");
	const id = c.req.param("id");
	if (id === user.sessionId) {
		throw new AppError("Bieżącej sesji nie można odwołać — użyj „Wyloguj się”.", 400);
	}
	const revoked = await orNotFound(revokeSession(id, user.userId, new Date()));
	c.executionCtx.waitUntil(
		notifySessionsRevoked(c.env, { userId: user.userId, sessionIds: [revoked.id] }),
	);
	return c.json({ data: { id: revoked.id } });
});

export default sessionsEndpoint;
