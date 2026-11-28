// SPDX-License-Identifier: AGPL-3.0-or-later
import { getImageUrl } from "./client";

describe("getImageUrl", () => {
	it("returns delivery URL for given variant", () => {
		const url = getImageUrl({
			accountHash: "abc123hash",
			cfImageId: "cf-img-456",
			variant: "thumbnail",
		});

		expect(url).toBe("https://imagedelivery.net/abc123hash/cf-img-456/thumbnail");
	});

	it("defaults to public variant", () => {
		const url = getImageUrl({
			accountHash: "abc123hash",
			cfImageId: "cf-img-456",
		});

		expect(url).toBe("https://imagedelivery.net/abc123hash/cf-img-456/public");
	});
});
