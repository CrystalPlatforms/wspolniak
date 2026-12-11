// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Założenia kodowane przez te testy (#254): NAV_ITEMS to jedno źródło prawdy
 * nawigacji — stabilne klucze są unikalne, a podzbiory (pasek mobile) biorą
 * pozycje po kluczu przez navItem().
 */
import { NAV_ITEMS, navItem } from "./nav-items";

describe("nav-items", () => {
	it("NAV_ITEMS keys are unique", () => {
		const keys = NAV_ITEMS.map((item) => item.key);
		expect(new Set(keys).size).toBe(keys.length);
	});

	it("navItem returns feed and albums entries", () => {
		expect(navItem("feed").to).toBe("/app");
		expect(navItem("feed").label).toBe("Feed");
		expect(navItem("albums").to).toBe("/app/albums");
		expect(navItem("albums").label).toBe("Albumy");
	});

	it("navItem throws on unknown key", () => {
		expect(() => navItem("nope" as never)).toThrow();
	});
});
