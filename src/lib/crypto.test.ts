// SPDX-License-Identifier: AGPL-3.0-or-later

import { constantTimeEqual, hmacSha256, hmacSha256Base64Url, sha256Hex } from "./crypto";
import { base64ToBytes, bytesToHex } from "./encoding";

// RFC 4231, przypadek 2: klucz "Jefe", dane "what do ya want for nothing?".
const HMAC_KEY = "Jefe";
const HMAC_DATA = "what do ya want for nothing?";
const HMAC_HEX = "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843";

describe("hmacSha256", () => {
	it("matches the RFC 4231 test vector for a text key and text data", async () => {
		expect(bytesToHex(await hmacSha256(HMAC_KEY, HMAC_DATA))).toBe(HMAC_HEX);
	});

	it("takes raw bytes as key and data too", async () => {
		const encoder = new TextEncoder();

		expect(bytesToHex(await hmacSha256(encoder.encode(HMAC_KEY), encoder.encode(HMAC_DATA)))).toBe(
			HMAC_HEX,
		);
	});

	it("exposes the signature as unpadded base64url", async () => {
		const signature = await hmacSha256Base64Url(HMAC_KEY, HMAC_DATA);

		expect(signature).toMatch(/^[A-Za-z0-9_-]{43}$/);
		expect(bytesToHex(base64ToBytes(signature))).toBe(HMAC_HEX);
	});
});

describe("sha256Hex", () => {
	it("matches the FIPS 180-2 vector for abc", async () => {
		expect(await sha256Hex("abc")).toBe(
			"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
		);
	});
});

describe("constantTimeEqual", () => {
	it("is true only for identical strings", () => {
		expect(constantTimeEqual("podpis", "podpis")).toBe(true);
		expect(constantTimeEqual("", "")).toBe(true);
		expect(constantTimeEqual("podpis", "podpiX")).toBe(false);
		expect(constantTimeEqual("podpis", "podpis2")).toBe(false);
	});
});
