// SPDX-License-Identifier: AGPL-3.0-or-later
import { Hono } from "hono";
import { hashToken } from "@/db/identity/crypto";
import { findUserByTokenHash } from "@/db/identity/queries";
import { createSessionCookie } from "@/db/identity/session";
import authRoute from "./auth";

vi.mock("@/db/identity/queries", () => ({
	findUserByTokenHash: vi.fn(),
}));

vi.mock("@/db/identity/session", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/db/identity/session")>();
	return { ...actual, createSessionCookie: vi.fn() };
});

const mockFindUser = vi.mocked(findUserByTokenHash);
const mockCreateSession = vi.mocked(createSessionCookie);

const user = {
	id: "user-1",
	name: "Tomek",
	role: "admin",
	tokenHash: "hashed",
	deletedAt: null,
	createdAt: new Date(),
	aiOptIn: false,
	aiBlocked: false,
} as const;

function createApp() {
	const app = new Hono<{ Bindings: { SESSION_SECRET: string } }>();
	app.route("/app/u", authRoute);
	return app;
}

describe("GET /app/u/:token", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockCreateSession.mockResolvedValue("jwt-cookie-value");
	});

	it("logs in by the SHA-256 of the token, sets the session cookie and redirects to /app", async () => {
		mockFindUser.mockResolvedValue(user);

		const app = createApp();
		const res = await app.request("/app/u/some-token", undefined, {
			SESSION_SECRET: "test-secret",
		});

		expect(res.status).toBe(302);
		expect(res.headers.get("Location")).toBe("/app");
		expect(mockFindUser).toHaveBeenCalledWith(await hashToken("some-token"));
		expect(mockCreateSession).toHaveBeenCalledWith(user, "test-secret");

		const setCookie = res.headers.get("Set-Cookie") ?? "";
		expect(setCookie).toContain("session=jwt-cookie-value");
		expect(setCookie).toContain("HttpOnly");
		expect(setCookie).toContain("SameSite=Lax");
		expect(setCookie).toContain("Max-Age=31536000");
		expect(setCookie).toContain("Path=/");
		expect(setCookie).not.toContain("Secure");
	});

	it("marks the cookie Secure over https", async () => {
		mockFindUser.mockResolvedValue(user);

		const app = createApp();
		const res = await app.request("https://wspolniak.test/app/u/some-token", undefined, {
			SESSION_SECRET: "test-secret",
		});

		expect(res.status).toBe(302);
		expect(res.headers.get("Set-Cookie")).toContain("Secure");
	});

	it("redirects to /auth/error for invalid token", async () => {
		mockFindUser.mockResolvedValue(null);

		const app = createApp();
		const res = await app.request("/app/u/bad-token", undefined, {
			SESSION_SECRET: "test-secret",
		});

		expect(res.status).toBe(302);
		expect(res.headers.get("Location")).toBe("/auth/error");
		expect(res.headers.get("Set-Cookie")).toBeNull();
	});
});
