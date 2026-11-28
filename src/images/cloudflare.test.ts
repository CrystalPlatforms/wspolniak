// SPDX-License-Identifier: AGPL-3.0-or-later
import { cloudflareImagesFromEnv, createDirectUploadUrlBatch, deleteCfImages } from "./cloudflare";

const credentials = { accountId: "acc-1", apiToken: "token-1" };

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

afterEach(() => {
	vi.restoreAllMocks();
	// vi.restoreAllMocks nie czyści historii wywołań dla vi.fn() (działa tylko dla spyOn),
	// więc licznik mockFetch kumulowałby się między testami — czyścimy ręcznie.
	mockFetch.mockClear();
});

function uploaded(id: string) {
	return {
		ok: true,
		json: () => Promise.resolve({ result: { id, uploadURL: `https://upload/${id}` } }),
	};
}

describe("cloudflareImagesFromEnv", () => {
	it("maps the Worker env keys to credentials", () => {
		expect(
			cloudflareImagesFromEnv({
				CLOUDFLARE_ACCOUNT_ID: "acc-9",
				CLOUDFLARE_IMAGES_API_TOKEN: "tok-9",
			}),
		).toEqual({ accountId: "acc-9", apiToken: "tok-9" });
	});
});

describe("createDirectUploadUrlBatch", () => {
	it("returns N upload pairs and calls the CF API N times, authorised, for count N", async () => {
		mockFetch
			.mockResolvedValueOnce(uploaded("img-1"))
			.mockResolvedValueOnce(uploaded("img-2"))
			.mockResolvedValueOnce(uploaded("img-3"));

		const result = await createDirectUploadUrlBatch(credentials, 3);

		expect(result).toEqual([
			{ cfImageId: "img-1", uploadURL: "https://upload/img-1" },
			{ cfImageId: "img-2", uploadURL: "https://upload/img-2" },
			{ cfImageId: "img-3", uploadURL: "https://upload/img-3" },
		]);
		expect(mockFetch).toHaveBeenCalledTimes(3);
		expect(mockFetch).toHaveBeenNthCalledWith(
			1,
			"https://api.cloudflare.com/client/v4/accounts/acc-1/images/v2/direct_upload",
			{ method: "POST", headers: { Authorization: "Bearer token-1" } },
		);
	});

	it("returns [] without calling the CF API for count 0", async () => {
		expect(await createDirectUploadUrlBatch(credentials, 0)).toEqual([]);
		expect(mockFetch).not.toHaveBeenCalled();
	});

	it("rejects with the API status when any request fails", async () => {
		mockFetch
			.mockResolvedValueOnce(uploaded("img-1"))
			.mockResolvedValueOnce({ ok: false, status: 500 });

		await expect(createDirectUploadUrlBatch(credentials, 2)).rejects.toThrow(
			"Cloudflare Images API error: 500",
		);
	});
});

describe("deleteCfImages", () => {
	it("deletes every image in parallel with the account token", async () => {
		mockFetch.mockResolvedValue({ ok: true });

		await deleteCfImages(credentials, ["img-1", "img-2"]);

		expect(mockFetch).toHaveBeenCalledTimes(2);
		expect(mockFetch).toHaveBeenNthCalledWith(
			2,
			"https://api.cloudflare.com/client/v4/accounts/acc-1/images/v1/img-2",
			{ method: "DELETE", headers: { Authorization: "Bearer token-1" } },
		);
	});

	it("treats an already-missing image (404) as success", async () => {
		mockFetch.mockResolvedValue({ ok: false, status: 404 });

		await expect(deleteCfImages(credentials, ["gone"])).resolves.toBeUndefined();
	});

	it("rejects on other API errors", async () => {
		mockFetch.mockResolvedValue({ ok: false, status: 403 });

		await expect(deleteCfImages(credentials, ["img-1"])).rejects.toThrow(
			"Cloudflare Images API error: 403",
		);
	});
});
