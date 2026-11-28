// SPDX-License-Identifier: AGPL-3.0-or-later
import type { z } from "zod";
import { createMemberSchema, updateMemberNameSchema } from "./schema";

function firstIssue(schema: z.ZodType, input: unknown): string | undefined {
	const result = schema.safeParse(input);
	return result.success ? undefined : result.error.issues[0]?.message;
}

describe("createMemberSchema", () => {
	it("trims the name", () => {
		expect(createMemberSchema.parse({ name: "  Kasia  " })).toEqual({ name: "Kasia" });
	});

	it("rejects a missing or blank name with 'Name is required'", () => {
		expect(firstIssue(createMemberSchema, {})).toBe("Name is required");
		expect(firstIssue(createMemberSchema, { name: "   " })).toBe("Name is required");
		expect(firstIssue(createMemberSchema, { name: 7 })).toBe("Name is required");
	});

	it("has no upper length limit", () => {
		expect(createMemberSchema.safeParse({ name: "a".repeat(300) }).success).toBe(true);
	});
});

describe("updateMemberNameSchema", () => {
	it("accepts a name of exactly 30 characters", () => {
		const exact = "a".repeat(30);
		expect(updateMemberNameSchema.parse({ name: exact })).toEqual({ name: exact });
	});

	it("rejects 31 characters with 'Name max 30 characters'", () => {
		expect(firstIssue(updateMemberNameSchema, { name: "a".repeat(31) })).toBe(
			"Name max 30 characters",
		);
	});

	it("measures the name after trimming", () => {
		expect(updateMemberNameSchema.safeParse({ name: `${"a".repeat(30)}   ` }).success).toBe(true);
	});

	it("reports a blank name as required, not as too long", () => {
		expect(firstIssue(updateMemberNameSchema, { name: "" })).toBe("Name is required");
	});
});
