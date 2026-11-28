// SPDX-License-Identifier: AGPL-3.0-or-later
import type { z } from "zod";
import {
	maintenanceUpdateSchema,
	shareCodeSchema,
	shareLoginSchema,
	shareVerifySchema,
} from "./schema";

function firstIssue(schema: z.ZodType, input: unknown): string | undefined {
	const result = schema.safeParse(input);
	return result.success ? undefined : result.error.issues[0]?.message;
}

describe("shareCodeSchema", () => {
	it("trims the code and accepts 4–20 digits", () => {
		expect(shareCodeSchema.parse({ code: "  4827  " })).toEqual({ code: "4827" });
		expect(shareCodeSchema.parse({ code: "1".repeat(20) })).toEqual({ code: "1".repeat(20) });
	});

	it("rejects anything outside 4–20 digits with the digits rule", () => {
		const message = "Share code must be 4-20 digits";
		expect(firstIssue(shareCodeSchema, { code: "123" })).toBe(message);
		expect(firstIssue(shareCodeSchema, { code: "1".repeat(21) })).toBe(message);
		expect(firstIssue(shareCodeSchema, { code: "abcd1234" })).toBe(message);
	});

	it("reports a missing or blank code as required before the digits rule", () => {
		expect(firstIssue(shareCodeSchema, {})).toBe("Code is required");
		expect(firstIssue(shareCodeSchema, { code: "   " })).toBe("Code is required");
		expect(firstIssue(shareCodeSchema, { code: 1219 })).toBe("Code is required");
	});
});

describe("shareVerifySchema / shareLoginSchema", () => {
	it("accept a body without a code (the endpoint answers 'Invalid code', not a validation error)", () => {
		expect(shareVerifySchema.parse({})).toEqual({});
		expect(shareLoginSchema.parse({})).toEqual({});
	});

	it("login reads the optional memberId", () => {
		expect(shareLoginSchema.parse({ code: "4827", memberId: "u2" })).toEqual({
			code: "4827",
			memberId: "u2",
		});
	});
});

describe("maintenanceUpdateSchema", () => {
	it("trims texts and accepts exactly the limits (200 / 100 / 50)", () => {
		const message = "a".repeat(200);
		const subtitle = "b".repeat(100);
		const icon = "c".repeat(50);

		expect(maintenanceUpdateSchema.parse({ message: ` ${message} `, subtitle, icon })).toEqual({
			message,
			subtitle,
			icon,
		});
	});

	it("rejects one character over each limit with the matching message", () => {
		expect(firstIssue(maintenanceUpdateSchema, { message: "a".repeat(201) })).toBe(
			"Message max 200 characters",
		);
		expect(firstIssue(maintenanceUpdateSchema, { subtitle: "b".repeat(101) })).toBe(
			"Subtitle max 100 characters",
		);
		expect(firstIssue(maintenanceUpdateSchema, { icon: "c".repeat(51) })).toBe(
			"Icon max 50 characters",
		);
	});

	it("reports the message limit before the subtitle limit", () => {
		expect(
			firstIssue(maintenanceUpdateSchema, { message: "a".repeat(201), subtitle: "b".repeat(101) }),
		).toBe("Message max 200 characters");
	});

	it("treats an empty text as no change", () => {
		expect(maintenanceUpdateSchema.parse({ message: "", subtitle: "   " })).toEqual({});
	});

	it("ignores a non-boolean enabled instead of rejecting it", () => {
		expect(maintenanceUpdateSchema.parse({ enabled: "tak", message: "X" })).toEqual({
			message: "X",
		});
	});

	it("keeps a boolean enabled, also false", () => {
		expect(maintenanceUpdateSchema.parse({ enabled: false })).toEqual({ enabled: false });
	});
});
