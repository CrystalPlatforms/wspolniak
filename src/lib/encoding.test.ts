// SPDX-License-Identifier: AGPL-3.0-or-later
import {
	base64ToBytes,
	base64UrlToText,
	bytesToBase64,
	bytesToBase64Url,
	bytesToHex,
	textToBase64Url,
} from "./encoding";

const ALL_BYTES = Uint8Array.from({ length: 256 }, (_, value) => value);

describe("base64 codecs", () => {
	it("round-trips every byte value through base64url", () => {
		const encoded = bytesToBase64Url(ALL_BYTES);

		expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
		expect(base64ToBytes(encoded)).toEqual(ALL_BYTES);
	});

	it("replaces + and / with URL-safe characters and strips the padding", () => {
		const bytes = new Uint8Array([0xfb, 0xff, 0xbf]);

		expect(bytesToBase64(bytes)).toBe("+/+/");
		expect(bytesToBase64Url(bytes)).toBe("-_-_");
	});

	it("decodes standard base64 and unpadded base64url alike", () => {
		expect(Array.from(base64ToBytes("+/+/"))).toEqual([0xfb, 0xff, 0xbf]);
		expect(Array.from(base64ToBytes("-_-_"))).toEqual([0xfb, 0xff, 0xbf]);
		expect(Array.from(base64ToBytes("AQ"))).toEqual([1]);
		expect(Array.from(base64ToBytes(""))).toEqual([]);
	});
});

describe("text codecs", () => {
	it("round-trips UTF-8 text, also outside ASCII, through base64url", () => {
		const encoded = textToBase64Url("Zażółć gęślą jaźń 🎉");

		expect(encoded).not.toContain(" ");
		expect(base64UrlToText(encoded)).toBe("Zażółć gęślą jaźń 🎉");
	});
});

describe("bytesToHex", () => {
	it("renders each byte as two lower-case hex digits", () => {
		expect(bytesToHex(new Uint8Array([0, 15, 255]))).toBe("000fff");
		expect(bytesToHex(new Uint8Array())).toBe("");
	});
});
