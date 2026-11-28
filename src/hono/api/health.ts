// SPDX-License-Identifier: AGPL-3.0-or-later
import { checkDatabase } from "@/db/health";
import { createHono } from "@/hono/factory";

const healthEndpoint = createHono();

healthEndpoint.get("/live", (c) =>
	c.json({
		status: "ok",
		time: new Date().toISOString(),
	}),
);

healthEndpoint.get("/ready", async (c) => {
	const database = await checkDatabase();
	const connected = database === "connected";
	return c.json(
		{
			status: connected ? "ok" : "degraded",
			env: c.env.CLOUDFLARE_ENV ?? "unknown",
			service: "wspolniak",
			time: new Date().toISOString(),
			database,
		},
		connected ? 200 : 503,
	);
});

export default healthEndpoint;
