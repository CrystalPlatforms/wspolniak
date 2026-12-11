// SPDX-License-Identifier: AGPL-3.0-or-later

import { notifySessionsRevoked } from "@/core/notify";
import {
	createMember,
	createMemberSchema,
	listActiveMembers,
	magicLinkPath,
	regenerateMemberToken,
	softDeleteMember,
	updateMemberName,
	updateMemberNameSchema,
} from "@/db/identity";
import {
	getMaintenanceConfig,
	getShareCode,
	maintenanceUpdateSchema,
	setShareCode,
	shareCodeSchema,
	updateMaintenance,
} from "@/db/instance";
import { listActiveSessions, revokeAllActiveSessions, revokeSession } from "@/db/sessions";
import { getStatsSummary } from "@/db/stats";
import { createAuthedApi, getOrigin } from "@/hono/factory";
import { orNotFound, parseJson } from "@/hono/http";
import { adminMiddleware } from "@/hono/middleware/admin";

const adminEndpoint = createAuthedApi();

adminEndpoint.use("*", adminMiddleware());

adminEndpoint.post("/members", async (c) => {
	const { name } = await parseJson(c, createMemberSchema, { firstIssue: true });
	const { user, plaintextToken } = await createMember(name);
	const magicLink = `${getOrigin(c)}${magicLinkPath(plaintextToken)}`;

	return c.json(
		{ data: { user: { id: user.id, name: user.name, role: user.role }, magicLink } },
		201,
	);
});

adminEndpoint.get("/members", async (c) => {
	const members = await listActiveMembers();
	const data = members.map((m) => ({
		id: m.id,
		name: m.name,
		role: m.role,
		createdAt: m.createdAt,
	}));
	return c.json({ data });
});

adminEndpoint.post("/members/:id/regenerate", async (c) => {
	const userId = c.req.param("id");
	const { plaintextToken } = await regenerateMemberToken(userId);
	const magicLink = `${getOrigin(c)}${magicLinkPath(plaintextToken)}`;

	return c.json({ data: { magicLink } });
});

adminEndpoint.delete("/members/:id", async (c) => {
	const userId = c.req.param("id");
	await softDeleteMember(userId);
	return c.json({ data: { deleted: true } });
});

adminEndpoint.patch("/members/:id", async (c) => {
	const { name } = await parseJson(c, updateMemberNameSchema, { firstIssue: true });

	const updated = await updateMemberName(c.req.param("id"), name);
	return c.json({ data: { id: updated.id, name: updated.name } });
});

adminEndpoint.get("/share-code", async (c) => {
	const code = await getShareCode();
	return c.json({ data: { code } });
});

adminEndpoint.put("/share-code", async (c) => {
	const { code } = await parseJson(c, shareCodeSchema, { firstIssue: true });
	await setShareCode(code);
	return c.json({ data: { code } });
});

adminEndpoint.get("/maintenance", async (c) => {
	const config = await getMaintenanceConfig();
	return c.json({ data: config });
});

adminEndpoint.put("/maintenance", async (c) => {
	const update = await parseJson(c, maintenanceUpdateSchema, { firstIssue: true });
	await updateMaintenance(update);
	const config = await getMaintenanceConfig();
	return c.json({ data: config });
});

adminEndpoint.get("/stats", async (c) => {
	const summary = await getStatsSummary(new Date());
	return c.json({ data: summary });
});

/** Aktywne sesje członka zasilą dialog „i" — bez flagi bieżącej, sortowanie po aktywności. */
adminEndpoint.get("/members/:id/sessions", async (c) => {
	const rows = await listActiveSessions(c.req.param("id"), new Date());
	return c.json({
		data: rows.map((s) => ({
			id: s.id,
			deviceLabel: s.deviceLabel,
			lastActiveAt: s.lastActiveAt.toISOString(),
			createdAt: s.createdAt.toISOString(),
		})),
	});
});

/** Odwołanie pojedynczej sesji członka; cudza/nieistniejąca/już odwołana → 404. */
adminEndpoint.delete("/members/:id/sessions/:sid", async (c) => {
	const revoked = await orNotFound(
		revokeSession(c.req.param("sid"), c.req.param("id"), new Date()),
	);
	c.executionCtx.waitUntil(
		notifySessionsRevoked(c.env, { userId: c.req.param("id"), sessionIds: [revoked.id] }),
	);
	return c.json({ data: { id: revoked.id } });
});

/** Odwołanie wszystkich aktywnych sesji członka jednym aktem; zwraca liczbę. Idempotentne. */
adminEndpoint.post("/members/:id/sessions/revoke-all", async (c) => {
	const revokedIds = await revokeAllActiveSessions(c.req.param("id"), new Date());
	c.executionCtx.waitUntil(
		notifySessionsRevoked(c.env, { userId: c.req.param("id"), sessionIds: revokedIds }),
	);
	return c.json({ data: { revoked: revokedIds.length } });
});

export default adminEndpoint;
