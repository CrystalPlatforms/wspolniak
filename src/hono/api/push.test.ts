// SPDX-License-Identifier: AGPL-3.0-or-later
import { Hono } from "hono";
import { deleteSubscriptionByEndpoint, saveSubscription } from "@/db/push-subscriptions/queries";
import { mockSessionUser, SESSION_COOKIE } from "@/test/api-session";
import pushEndpoint from "./push";

vi.mock("@/db/identity/queries", () => ({
	resolveSessionUser: vi.fn(),
}));

vi.mock("@/db/push-subscriptions/queries", () => ({
	saveSubscription: vi.fn(),
	deleteSubscriptionByEndpoint: vi.fn(),
}));

const mockSave = vi.mocked(saveSubscription);
const mockDelete = vi.mocked(deleteSubscriptionByEndpoint);

function createApi() {
	const api = new Hono<{
		Bindings: { SESSION_SECRET: string; VAPID_PUBLIC_KEY?: string };
	}>().basePath("/api/app");
	api.route("/push", pushEndpoint);
	return api;
}

const env = { SESSION_SECRET: "secret", VAPID_PUBLIC_KEY: "test-vapid-public-key" };

function postJson(path: string, method: string, payload: unknown) {
	return createApi().request(
		path,
		{
			method,
			headers: { "Content-Type": "application/json", Cookie: SESSION_COOKIE },
			body: JSON.stringify(payload),
		},
		env,
	);
}

const subscription = {
	endpoint: "https://push.example.com/sub1",
	keys: { p256dh: "key1", auth: "auth1" },
};

beforeEach(() => {
	vi.clearAllMocks();
	mockSessionUser({ userId: "u1", name: "Tomek", role: "member" });
});

describe("GET /api/app/push/vapid-key", () => {
	it("returns the VAPID public key without a session", async () => {
		mockSessionUser(null);

		const res = await createApi().request("/api/app/push/vapid-key", {}, env);

		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: { publicKey: string } };
		expect(body.data.publicKey).toBe("test-vapid-public-key");
	});

	it("returns 503 when VAPID_PUBLIC_KEY is missing", async () => {
		const res = await createApi().request(
			"/api/app/push/vapid-key",
			{},
			{ SESSION_SECRET: "secret" },
		);

		expect(res.status).toBe(503);
		const body = (await res.json()) as { error: string };
		expect(body.error).toBe("Push not configured");
	});
});

describe("POST /api/app/push/subscribe", () => {
	it("saves a push subscription for the authenticated user", async () => {
		const saved = {
			id: "sub-1",
			userId: "u1",
			endpoint: subscription.endpoint,
			p256dh: "key1",
			auth: "auth1",
			sessionId: null,
			createdAt: new Date(),
		};
		mockSave.mockResolvedValue(saved);

		const res = await postJson("/api/app/push/subscribe", "POST", subscription);

		expect(res.status).toBe(201);
		const body = (await res.json()) as { data: unknown };
		expect(body.data).toEqual({ ...saved, createdAt: saved.createdAt.toISOString() });
		expect(mockSave).toHaveBeenCalledWith({
			userId: "u1",
			endpoint: subscription.endpoint,
			p256dh: "key1",
			auth: "auth1",
			sessionId: null,
		});
	});

	it("binds the subscription to the request's session and refreshes the binding on re-save", async () => {
		mockSave.mockImplementation((input) =>
			Promise.resolve({
				id: "sub-1",
				userId: "u1",
				endpoint: subscription.endpoint,
				p256dh: "key1",
				auth: "auth1",
				sessionId: input.sessionId ?? null,
				createdAt: new Date(),
			}),
		);

		mockSessionUser({ userId: "u1", name: "Tomek", role: "member", sessionId: "sess-9" });
		await postJson("/api/app/push/subscribe", "POST", subscription);
		expect(mockSave).toHaveBeenLastCalledWith(expect.objectContaining({ sessionId: "sess-9" }));

		// Re-zapis z tej samej maszyny po ponownym logowaniu odświeża dowiązanie.
		mockSessionUser({ userId: "u1", name: "Tomek", role: "member", sessionId: "sess-10" });
		await postJson("/api/app/push/subscribe", "POST", subscription);
		expect(mockSave).toHaveBeenLastCalledWith(expect.objectContaining({ sessionId: "sess-10" }));
	});

	it("returns 400 { error: 'Validation failed' } on invalid subscription data", async () => {
		const res = await postJson("/api/app/push/subscribe", "POST", { endpoint: "not-a-url" });

		expect(res.status).toBe(400);
		const body = (await res.json()) as { error: string; details?: unknown };
		expect(body.error).toBe("Validation failed");
		expect(body.details).toBeDefined();
	});

	it("returns 401 without session", async () => {
		mockSessionUser(null);

		const res = await postJson("/api/app/push/subscribe", "POST", subscription);

		expect(res.status).toBe(401);
		expect(mockSave).not.toHaveBeenCalled();
	});
});

describe("DELETE /api/app/push/subscribe", () => {
	it("deletes subscription by endpoint", async () => {
		mockDelete.mockResolvedValue(true);

		const res = await postJson("/api/app/push/subscribe", "DELETE", {
			endpoint: subscription.endpoint,
		});

		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: { ok: boolean } };
		expect(body.data.ok).toBe(true);
		expect(mockDelete).toHaveBeenCalledWith(subscription.endpoint);
	});

	it("returns 401 without session", async () => {
		mockSessionUser(null);

		const res = await postJson("/api/app/push/subscribe", "DELETE", {
			endpoint: subscription.endpoint,
		});

		expect(res.status).toBe(401);
		expect(mockDelete).not.toHaveBeenCalled();
	});
});
