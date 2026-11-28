// SPDX-License-Identifier: AGPL-3.0-or-later
import { ApiError } from "@/api/client";
import { fetchPost } from "@/api/posts";

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

const json = (status: number, body: unknown) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});

beforeEach(() => {
	mockFetch.mockReset();
});

describe("fetchPost", () => {
	it("zwraca post z meta (hash konta zdjęć) dla 200", async () => {
		mockFetch.mockResolvedValue(
			json(200, { data: { id: "p1", description: null }, meta: { imageAccountHash: "hash-1" } }),
		);

		await expect(fetchPost("p1")).resolves.toEqual({
			data: { id: "p1", description: null },
			meta: { imageAccountHash: "hash-1" },
		});
		expect(mockFetch).toHaveBeenCalledWith("/api/app/posts/p1", { method: "GET" });
	});

	it("404 → null (post nie istnieje albo usunięty), bez rzucania", async () => {
		mockFetch.mockResolvedValue(json(404, { error: "Not found" }));

		await expect(fetchPost("missing")).resolves.toBeNull();
	});

	it.each([403, 500])("inny błąd (%s) → ApiError propaguje", async (status) => {
		mockFetch.mockResolvedValue(json(status, { error: "boom" }));

		const error = await fetchPost("p1").catch((e: unknown) => e);

		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({ status, message: "boom" });
	});
});
