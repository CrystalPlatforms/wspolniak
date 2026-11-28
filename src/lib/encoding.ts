// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Kodeki bajtów wspólne dla Web Crypto (tokeny, JWT, VAPID, szyfrowanie tokenu YouTube).
 * Wszystkie funkcje działają w Node i w Cloudflare Workers (globalne `btoa`/`atob`).
 */

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** Bajty → base64 ze standardowym alfabetem i paddingiem (format blobów przechowywanych w bazie). */
export function bytesToBase64(bytes: Uint8Array): string {
	let binary = "";
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary);
}

/** Bajty → base64url (alfabet URL-safe, bez paddingiem) — segmenty JWT, tokeny, podpisy. */
export function bytesToBase64Url(bytes: Uint8Array): string {
	return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** base64 → bajty; przyjmuje też wariant base64url, z paddingiem albo bez. */
export function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
	const binary = atob(base64.replace(/-/g, "+").replace(/_/g, "/"));
	return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

/** Tekst UTF-8 → base64url. */
export function textToBase64Url(text: string): string {
	return bytesToBase64Url(encoder.encode(text));
}

/** base64url → tekst UTF-8. */
export function base64UrlToText(encoded: string): string {
	return decoder.decode(base64ToBytes(encoded));
}

/** Bajty → hex małymi literami (np. odcisk SHA-256 tokenu magic linka). */
export function bytesToHex(bytes: Uint8Array): string {
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
