// SPDX-License-Identifier: AGPL-3.0-or-later

import { magicLinkPath } from "@/db/identity/magic-link";
import {
	createMember,
	listActiveMembers,
	regenerateMemberToken,
	softDeleteMember,
	updateMemberName,
} from "@/db/identity/queries";
import { createMemberSchema, updateMemberNameSchema } from "@/db/identity/schema";
import {
	getMaintenanceConfig,
	getShareCode,
	setShareCode,
	updateMaintenance,
} from "@/db/instance/queries";
import { maintenanceUpdateSchema, shareCodeSchema } from "@/db/instance/schema";
import { getStatsSummary } from "@/db/stats";
import { createAuthedApi, getOrigin } from "@/hono/factory";
import { parseJson } from "@/hono/http";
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

export default adminEndpoint;
