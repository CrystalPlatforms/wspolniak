// SPDX-License-Identifier: AGPL-3.0-or-later
import { UnexpectedResultError } from "@/core/errors";
import { firstRow, requireRow } from "./rows";

describe("firstRow", () => {
	it("returns the first row or null for an empty result", () => {
		expect(firstRow([{ id: "a" }, { id: "b" }])).toEqual({ id: "a" });
		expect(firstRow([])).toBeNull();
	});
});

describe("requireRow", () => {
	it("returns the first row", () => {
		expect(requireRow([{ id: "a" }], "createAlbum")).toEqual({ id: "a" });
	});

	it("throws a typed error naming the operation when no row came back", () => {
		expect(() => requireRow([], "createAlbum")).toThrow(UnexpectedResultError);
		expect(() => requireRow([], "createAlbum")).toThrow("createAlbum: query returned no row");
	});
});
