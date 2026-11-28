// SPDX-License-Identifier: AGPL-3.0-or-later
import { bytesToBase64Url, bytesToHex } from "./encoding";

const encoder = new TextEncoder();

type KeyMaterial = string | Uint8Array;

function toBytes(value: KeyMaterial): Uint8Array<ArrayBuffer> {
	// Kopia do własnego ArrayBuffer — Web Crypto nie przyjmuje widoków na SharedArrayBuffer.
	return typeof value === "string" ? encoder.encode(value) : new Uint8Array(value);
}

/** HMAC-SHA-256: klucz to sekret (tekst) albo surowe bajty (np. sól HKDF); wynik to surowe bajty. */
export async function hmacSha256(
	key: KeyMaterial,
	data: KeyMaterial,
): Promise<Uint8Array<ArrayBuffer>> {
	const cryptoKey = await crypto.subtle.importKey(
		"raw",
		toBytes(key),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	return new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, toBytes(data)));
}

/** Podpis HMAC-SHA-256 tekstem-sekretem, gotowy do wklejenia w URL/cookie/token: base64url. */
export async function hmacSha256Base64Url(secret: string, message: string): Promise<string> {
	return bytesToBase64Url(await hmacSha256(secret, message));
}

/** Odcisk SHA-256 tekstu jako hex małymi literami. */
export async function sha256Hex(text: string): Promise<string> {
	return bytesToHex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text))));
}

/**
 * Porównanie w stałym czasie — dla podpisów i MAC-ów. Zwykłe `!==` wychodzi z pętlą przy
 * pierwszej różnicy, więc czas porównania zdradza długość wspólnego prefiksu.
 */
export function constantTimeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diff === 0;
}
