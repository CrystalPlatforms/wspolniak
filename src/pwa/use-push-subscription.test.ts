// SPDX-License-Identifier: AGPL-3.0-or-later
import { act, renderHook } from "@testing-library/react";
import { usePushSubscription } from "./use-push-subscription";

// Klucz VAPID to 65 bajtów (punkt P-256) — hook dekoduje go z base64 przed pushManager.subscribe.
const VAPID_KEY = btoa("v".repeat(65));
const ENDPOINT = "https://fcm.googleapis.com/fcm/send/abc";

function jsonResponse(payload: unknown, status = 200): Response {
	return new Response(JSON.stringify(payload), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

function stubPushApi(options: { vapidStatus?: number; saveStatus?: number } = {}) {
	const { vapidStatus = 200, saveStatus = 201 } = options;
	const fetchMock = vi.fn<typeof fetch>().mockImplementation((input) => {
		const url = String(input);
		if (url.endsWith("/vapid-key")) {
			return Promise.resolve(
				jsonResponse(
					vapidStatus === 200
						? { data: { publicKey: VAPID_KEY } }
						: { error: "Push not configured" },
					vapidStatus,
				),
			);
		}
		return Promise.resolve(
			jsonResponse(saveStatus === 201 ? { data: { id: "s1" } } : { error: "boom" }, saveStatus),
		);
	});
	vi.stubGlobal("fetch", fetchMock);
	return fetchMock;
}

/** `navigator.serviceWorker.ready` → rejestracja bez istniejącej subskrypcji. */
function stubServiceWorker() {
	const subscription = {
		toJSON: () => ({ endpoint: ENDPOINT, keys: { p256dh: "p256", auth: "auth" } }),
		unsubscribe: vi.fn().mockResolvedValue(true),
	} as unknown as PushSubscription;
	const pushManager = {
		getSubscription: vi.fn().mockResolvedValue(null),
		subscribe: vi.fn().mockResolvedValue(subscription),
	};
	Object.defineProperty(navigator, "serviceWorker", {
		value: { ready: Promise.resolve({ pushManager }) },
		configurable: true,
	});
	return pushManager;
}

beforeEach(() => {
	vi.stubGlobal("PushManager", class {});
	vi.stubGlobal("Notification", {
		permission: "default",
		requestPermission: vi.fn().mockResolvedValue("granted"),
	});
	vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	Reflect.deleteProperty(navigator, "serviceWorker");
});

describe("usePushSubscription", () => {
	it("subscribes with the server's VAPID key and saves the subscription", async () => {
		const fetchMock = stubPushApi();
		const pushManager = stubServiceWorker();
		const { result } = renderHook(() => usePushSubscription());

		await act(async () => {
			await result.current.subscribe();
		});

		expect(result.current.isSubscribed).toBe(true);
		expect(result.current.permission).toBe("granted");
		expect(pushManager.subscribe).toHaveBeenCalledWith({
			userVisibleOnly: true,
			applicationServerKey: expect.any(ArrayBuffer),
		});
		const saveCall = fetchMock.mock.calls.find(([url]) => url === "/api/app/push/subscribe");
		expect(saveCall?.[1]).toEqual(expect.objectContaining({ method: "POST" }));
		expect(JSON.parse(String(saveCall?.[1]?.body))).toEqual({
			endpoint: ENDPOINT,
			keys: { p256dh: "p256", auth: "auth" },
		});
	});

	it("stops without subscribing when the server has no VAPID key", async () => {
		const fetchMock = stubPushApi({ vapidStatus: 503 });
		const pushManager = stubServiceWorker();
		const { result } = renderHook(() => usePushSubscription());

		await act(async () => {
			await result.current.subscribe();
		});

		expect(result.current.isSubscribed).toBe(false);
		expect(pushManager.subscribe).not.toHaveBeenCalled();
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(console.error).toHaveBeenCalledWith("[push] vapid-key request failed", 503);
	});

	it("does not report the device as subscribed when saving fails", async () => {
		stubPushApi({ saveStatus: 500 });
		stubServiceWorker();
		const { result } = renderHook(() => usePushSubscription());

		await act(async () => {
			await result.current.subscribe();
		});

		expect(result.current.isSubscribed).toBe(false);
		expect(console.error).toHaveBeenCalledWith("[push] subscribe save failed", 500);
	});

	it("logs and does nothing when there is no service worker", async () => {
		Reflect.deleteProperty(navigator, "serviceWorker");
		const fetchMock = stubPushApi();
		const { result } = renderHook(() => usePushSubscription());

		await act(async () => {
			await result.current.subscribe();
		});

		expect(fetchMock).not.toHaveBeenCalled();
		expect(console.error).toHaveBeenCalledWith(
			"[push] Service Worker or PushManager not available",
		);
	});
});
