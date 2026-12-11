// SPDX-License-Identifier: AGPL-3.0-or-later

/** Etykieta dla User-Agent pustego albo nierozpoznanego. */
export const UNKNOWN_DEVICE_LABEL = "Nieznane urządzenie";

/** Rodzaj urządzenia dla ikony na liście sesji (issues #261/#262). */
export type DeviceKind = "phone" | "tablet" | "computer" | "unknown";

/**
 * Rodzaj z gotowej etykiety rejestru sesji („Mac · Chrome") — heurystyka po
 * nazwie systemu. „Nieznane urządzenie" i wszystko nierozpoznane → `unknown`.
 */
export function deviceKindFromLabel(label: string): DeviceKind {
	if (/iPad/i.test(label)) return "tablet";
	if (/iPhone|Android/i.test(label)) return "phone";
	if (/Windows|Mac|Linux/i.test(label)) return "computer";
	return "unknown";
}

/**
 * Etykieta urządzenia „system · przeglądarka" z User-Agent — heurystyka bez zależności
 * (rejestr sesji, #258). Kolejność sprawdzeń ma znaczenie: UA Chrome'a zawiera token
 * „Safari", UA iOS zawiera „like Mac OS X", UA Androida zawiera „Linux".
 */
export function deviceLabelFromUserAgent(userAgent: string | null | undefined): string {
	if (!userAgent) return UNKNOWN_DEVICE_LABEL;

	const system = detectSystem(userAgent);
	const browser = detectBrowser(userAgent);
	if (!system || !browser) return UNKNOWN_DEVICE_LABEL;

	return `${system} · ${browser}`;
}

function detectSystem(userAgent: string): string | null {
	if (/iPhone/i.test(userAgent)) return "iPhone";
	if (/iPad/i.test(userAgent)) return "iPad";
	if (/Android/i.test(userAgent)) return "Android";
	if (/Windows/i.test(userAgent)) return "Windows";
	if (/Mac OS X|Macintosh/i.test(userAgent)) return "Mac";
	if (/Linux/i.test(userAgent)) return "Linux";
	return null;
}

function detectBrowser(userAgent: string): string | null {
	if (/EdgiOS|Edg\/|Edge\//i.test(userAgent)) return "Edge";
	if (/SamsungBrowser/i.test(userAgent)) return "Samsung Internet";
	if (/CriOS|Chromium|Chrome/i.test(userAgent)) return "Chrome";
	if (/FxiOS|Firefox/i.test(userAgent)) return "Firefox";
	if (/Safari/i.test(userAgent)) return "Safari";
	return null;
}
