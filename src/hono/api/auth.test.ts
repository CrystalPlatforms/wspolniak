// SPDX-License-Identifier: AGPL-3.0-or-later
import { Hono } from "hono";
import { findUserByTokenHash } from "@/db/identity/queries";
import { createSessionCookie } from "@/db/identity/session";
import { createSession } from "@/db/sessions";
import { sha256Hex } from "@/lib/crypto";
import authRoute from "./auth";

vi.mock("@/db/identity/queries", () => ({
	findUserByTokenHash: vi.fn(),
}));

vi.mock("@/db/identity/session", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/db/identity/session")>();
	return { ...actual, createSessionCookie: vi.fn() };
});

vi.mock("@/db/sessions", () => ({
	createSession: vi.fn(),
}));

const mockFindUser = vi.mocked(findUserByTokenHash);
const mockCreateSessionCookie = vi.mocked(createSessionCookie);
const mockCreateSession = vi.mocked(createSession);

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
		mockCreateSessionCookie.mockResolvedValue("jwt-cookie-value");
		mockCreateSession.mockResolvedValue({
			id: "sess-1",
			userId: "user-1",
			deviceLabel: "Mac · Chrome",
			createdAt: new Date(),
			lastActiveAt: new Date(),
			revokedAt: null,
		});
	});

	it("logs in by the SHA-256 of the token, sets the session cookie and redirects to /app", async () => {
		mockFindUser.mockResolvedValue(user);

		const app = createApp();
		const res = await app.request("/app/u/some-token", undefined, {
			SESSION_SECRET: "test-secret",
		});

		expect(res.status).toBe(302);
		expect(res.headers.get("Location")).toBe("/app");
		expect(mockFindUser).toHaveBeenCalledWith(await sha256Hex("some-token"));
		expect(mockCreateSessionCookie).toHaveBeenCalledWith(user, "test-secret", "sess-1");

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

	it("registers the login as a session labelled from the request UA", async () => {
		mockFindUser.mockResolvedValue(user);

		const app = createApp();
		const res = await app.request(
			"/app/u/some-token",
			{
				headers: {
					"User-Agent":
						"Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
				},
			},
			{
				SESSION_SECRET: "test-secret",
			},
		);

		expect(res.status).toBe(302);
		expect(mockCreateSession).toHaveBeenCalledWith({
			userId: "user-1",
			deviceLabel: "iPhone · Safari",
		});
		expect(mockCreateSessionCookie).toHaveBeenCalledWith(user, "test-secret", "sess-1");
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
