// SPDX-License-Identifier: AGPL-3.0-or-later
import { Hono } from "hono";
import { resolveSessionUser } from "@/db/identity/queries";
import type { SessionPayload } from "@/db/identity/session";
import { mockSessionUser, SESSION_COOKIE } from "@/test/api-session";
import { authMiddleware } from "./auth";

vi.mock("@/db/identity/queries", () => ({
	resolveSessionUser: vi.fn(),
}));

function createTestApp() {
	const app = new Hono<{
		Bindings: { SESSION_SECRET: string };
		Variables: { user: SessionPayload };
	}>();
	app.use("*", authMiddleware());
	app.get("/test", (c) => c.json({ user: c.get("user") }));
	return app;
}

describe("authMiddleware", () => {
	const admin: SessionPayload = { userId: "u1", name: "Tomek", role: "admin" };

	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("sets the user resolved from the session cookie", async () => {
		mockSessionUser(admin);

		const res = await createTestApp().request(
			"/test",
			{ headers: { Cookie: SESSION_COOKIE } },
			{ SESSION_SECRET: "secret" },
		);

		expect(res.status).toBe(200);
		const body = (await res.json()) as { user: SessionPayload };
		expect(body.user).toEqual(admin);
		expect(vi.mocked(resolveSessionUser)).toHaveBeenCalledWith("test-session", "secret", undefined);
	});

	it("returns 401 when the session is missing, invalid or the account is gone", async () => {
		mockSessionUser(null);

		const res = await createTestApp().request(
			"/test",
			{ headers: { Cookie: "session=expired-or-tampered" } },
			{ SESSION_SECRET: "secret" },
		);

		expect(res.status).toBe(401);
		const body = (await res.json()) as { error: string };
		expect(body.error).toBe("Unauthorized");
	});

	it("asks the session reader about a request without any cookie", async () => {
		mockSessionUser(null);

		const res = await createTestApp().request("/test", {}, { SESSION_SECRET: "secret" });

		expect(res.status).toBe(401);
		expect(vi.mocked(resolveSessionUser)).toHaveBeenCalledWith(undefined, "secret", undefined);
	});

	it("passes the request UA to the session reader", async () => {
		mockSessionUser(admin);

		const res = await createTestApp().request(
			"/test",
			{
				headers: {
					Cookie: SESSION_COOKIE,
					"User-Agent":
						"Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
				},
			},
			{ SESSION_SECRET: "secret" },
		);

		expect(res.status).toBe(200);
		expect(vi.mocked(resolveSessionUser)).toHaveBeenCalledWith(
			"test-session",
			"secret",
			"Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
		);
	});
});
