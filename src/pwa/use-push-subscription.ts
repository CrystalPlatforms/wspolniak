// SPDX-License-Identifier: AGPL-3.0-or-later
import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import { fetchVapidKey, savePushSubscription } from "@/api/push";

type PushPermission = "default" | "granted" | "denied" | "unsupported";

interface UsePushSubscriptionResult {
	permission: PushPermission;
	isSubscribed: boolean;
	subscribe: () => Promise<void>;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
	const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
	const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
	const rawData = atob(base64);
	const outputArray = new Uint8Array(rawData.length);
	for (let i = 0; i < rawData.length; i++) {
		outputArray[i] = rawData.charCodeAt(i);
	}
	return outputArray;
}

function statusOf(error: unknown): unknown {
	return error instanceof ApiError ? error.status : error;
}

/** Klucz VAPID do `pushManager.subscribe`; null = push nie działa na tym serwerze. */
async function loadVapidKey(): Promise<string | null> {
	try {
		const key = await fetchVapidKey();
		if (key === null) {
			// biome-ignore lint/suspicious/noConsole: surface push subscribe failures for iOS PWA diagnosis
			console.error("[push] vapid-key response missing data");
		}
		return key;
	} catch (error) {
		// biome-ignore lint/suspicious/noConsole: surface push subscribe failures for iOS PWA diagnosis
		console.error("[push] vapid-key request failed", statusOf(error));
		return null;
	}
}

async function persistSubscription(subscription: PushSubscription): Promise<boolean> {
	try {
		await savePushSubscription(subscription);
		return true;
	} catch (error) {
		// biome-ignore lint/suspicious/noConsole: surface push subscribe failures for iOS PWA diagnosis
		console.error("[push] subscribe save failed", statusOf(error));
		return false;
	}
}

export function usePushSubscription(): UsePushSubscriptionResult {
	const [permission, setPermission] = useState<PushPermission>(() => {
		if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
		return Notification.permission;
	});
	const [isSubscribed, setIsSubscribed] = useState(false);

	useEffect(() => {
		if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

		navigator.serviceWorker.ready.then((registration) => {
			registration.pushManager.getSubscription().then((sub) => {
				setIsSubscribed(sub !== null);
			});
		});
	}, []);

	const subscribe = useCallback(async () => {
		try {
			if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
				// biome-ignore lint/suspicious/noConsole: surface push subscribe failures for iOS PWA diagnosis
				console.error("[push] Service Worker or PushManager not available");
				return;
			}

			const result = await Notification.requestPermission();
			setPermission(result);
			if (result !== "granted") return;

			const publicKey = await loadVapidKey();
			if (publicKey === null) return;

			const registration = await navigator.serviceWorker.ready;
			const subscription = await registration.pushManager.subscribe({
				userVisibleOnly: true,
				applicationServerKey: urlBase64ToUint8Array(publicKey).buffer as ArrayBuffer,
			});

			if (!(await persistSubscription(subscription))) return;

			setIsSubscribed(true);
		} catch (error) {
			// biome-ignore lint/suspicious/noConsole: surface push subscribe failures for iOS PWA diagnosis
			console.error("[push] subscribe threw", error);
		}
	}, []);

	return { permission, isSubscribed, subscribe };
}
