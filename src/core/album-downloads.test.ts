// SPDX-License-Identifier: AGPL-3.0-or-later
import { albumZipFilename } from "./album-downloads";

describe("albumZipFilename — nazwa pliku ZIP z tytułu albumu (#175)", () => {
	it("builds the zip name from the album title", () => {
		expect(albumZipFilename("Wakacje 2026")).toBe("Wakacje 2026 - zdjęcia.zip");
	});

	it("strips path separators and forbidden filename characters", () => {
		const zip = albumZipFilename('Ala: ma *kota*? "Kot/a\\b|c<d>e');
		expect(zip).not.toMatch(/[:*?"<>|/\\]/);
		expect(zip).toContain("Ala ma kota Kot a b c d e");
	});

	it("collapses whitespace and trims the result", () => {
		expect(albumZipFilename("  Wakacje   nad   morzem  ")).toBe("Wakacje nad morzem - zdjęcia.zip");
	});

	it("falls back to album for an empty title", () => {
		expect(albumZipFilename("   ")).toBe("album - zdjęcia.zip");
	});

	it("caps the name at 80 characters before the suffix", () => {
		const longTitle = "a".repeat(120);
		const base = albumZipFilename(longTitle).replace(" - zdjęcia.zip", "");
		expect(base.length).toBeLessThanOrEqual(80);
	});
});
