// SPDX-License-Identifier: AGPL-3.0-or-later
import { Hono } from "hono";
import { checkDatabase } from "@/db/health";
import healthEndpoint from "./health";

vi.mock("@/db/health", () => ({
	checkDatabase: vi.fn(),
}));

function createApi() {
	return new Hono<{ Bindings: { CLOUDFLARE_ENV: string } }>()
		.basePath("/api")
		.route("/health", healthEndpoint);
}

describe("health", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("GET /live is public and answers ok", async () => {
		const res = await createApi().request("/api/health/live");

		expect(res.status).toBe(200);
		const body = (await res.json()) as { status: string; time: string };
		expect(body.status).toBe("ok");
		expect(Number.isNaN(Date.parse(body.time))).toBe(false);
	});

	it("GET /ready reports the service and 200 when the database answers", async () => {
		vi.mocked(checkDatabase).mockResolvedValue("connected");

		const res = await createApi().request(
			"/api/health/ready",
			{},
			{ CLOUDFLARE_ENV: "production" },
		);

		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({
			status: "ok",
			env: "production",
			service: "wspolniak",
			time: expect.any(String),
			database: "connected",
		});
	});

	it("GET /ready answers 503 degraded when the database is down", async () => {
		vi.mocked(checkDatabase).mockResolvedValue("disconnected");

		const res = await createApi().request(
			"/api/health/ready",
			{},
			{ CLOUDFLARE_ENV: "production" },
		);

		expect(res.status).toBe(503);
		const body = (await res.json()) as { status: string; database: string };
		expect(body.status).toBe("degraded");
		expect(body.database).toBe("disconnected");
	});
});
