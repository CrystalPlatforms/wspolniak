// SPDX-License-Identifier: AGPL-3.0-or-later
import { fetchSharedPost } from "./public-posts";

const mockFetch = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", mockFetch);

const post = {
	id: "p1",
	authorId: "u1",
	description: null,
	videos: [],
	createdAt: "2026-08-01T10:00:00.000Z",
	updatedAt: "2026-08-01T10:00:00.000Z",
	author: { id: "u1", name: "Tomek" },
	images: [],
};

beforeEach(() => {
	mockFetch.mockReset();
});

describe("fetchSharedPost", () => {
	it("returns the public post with its image account hash", async () => {
		mockFetch.mockResolvedValue(
			new Response(JSON.stringify({ data: post, meta: { imageAccountHash: "hash" } }), {
				status: 200,
				headers: { "Content-Type": "application/json" },
			}),
		);

		await expect(fetchSharedPost("p1")).resolves.toEqual({
			data: post,
			meta: { imageAccountHash: "hash" },
		});
		expect(mockFetch).toHaveBeenCalledWith(
			"/api/public/posts/p1",
			expect.objectContaining({ method: "GET" }),
		);
	});

	it("returns null for a post that does not exist (404)", async () => {
		mockFetch.mockResolvedValue(
			new Response(JSON.stringify({ error: "Not found" }), { status: 404 }),
		);

		await expect(fetchSharedPost("missing")).resolves.toBeNull();
	});

	it("throws for other server failures", async () => {
		mockFetch.mockResolvedValue(new Response("Internal Server Error", { status: 500 }));

		await expect(fetchSharedPost("p1")).rejects.toThrow("Nie udało się pobrać posta");
	});
});
