// SPDX-License-Identifier: AGPL-3.0-or-later
// Kontrakt klienta albumów: każda funkcja trafia w endpoint `/api/app/albums…`
// właściwym czasownikiem i z ciałem JSON zgodnym ze schematem serwera.
import {
	addAlbumItems,
	albumUrl,
	albumZipUrl,
	createAlbum,
	deleteAlbum,
	fetchAddableAlbums,
	fetchAlbum,
	fetchAlbums,
	removeAlbumItem,
	updateAlbum,
} from "./albums";

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

const ok = (status: number, body: unknown) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});

const JSON_HEADERS = { "Content-Type": "application/json" };

beforeEach(() => {
	mockFetch.mockReset();
});

describe("album URLs", () => {
	it("builds the detail and ZIP URLs from the album id", () => {
		expect(albumUrl("a1")).toBe("/api/app/albums/a1");
		expect(albumZipUrl("a1")).toBe("/api/app/albums/a1/photos.zip");
	});
});

describe("album reads", () => {
	it("fetches the list, the detail and the addable albums with plain GETs", async () => {
		mockFetch.mockResolvedValueOnce(
			ok(200, { data: [{ id: "a1" }], meta: { imageAccountHash: "hash-1" } }),
		);
		mockFetch.mockResolvedValueOnce(
			ok(200, {
				data: { id: "a1", title: "Wakacje", items: [] },
				meta: { imageAccountHash: "hash-1" },
			}),
		);
		mockFetch.mockResolvedValueOnce(ok(200, { data: [{ id: "a1", title: "Wakacje" }] }));

		const list = await fetchAlbums();
		const detail = await fetchAlbum("a1");
		const addable = await fetchAddableAlbums();

		expect(mockFetch.mock.calls.map(([url]) => url)).toEqual([
			"/api/app/albums",
			"/api/app/albums/a1",
			"/api/app/albums?addable=1",
		]);
		expect(mockFetch).toHaveBeenCalledWith("/api/app/albums/a1", { method: "GET" });
		expect(list.meta.imageAccountHash).toBe("hash-1");
		expect(detail.data.title).toBe("Wakacje");
		expect(addable.data[0]?.title).toBe("Wakacje");
	});
});

describe("album writes", () => {
	it("creates the album with its initial photos", async () => {
		mockFetch.mockResolvedValue(ok(201, { data: { id: "a1", title: "Wakacje" } }));

		const created = await createAlbum({ title: "Wakacje", photoIds: ["cf-1"] });

		expect(mockFetch).toHaveBeenCalledWith("/api/app/albums", {
			method: "POST",
			headers: JSON_HEADERS,
			body: JSON.stringify({ title: "Wakacje", photoIds: ["cf-1"] }),
		});
		expect(created.data.id).toBe("a1");
	});

	it("adds items, updates the album and removes an item or the whole album", async () => {
		mockFetch.mockResolvedValue(ok(201, { data: { added: 1 } }));
		await addAlbumItems("a1", { kind: "post_photo", refs: ["cf-9"] });
		mockFetch.mockResolvedValue(ok(200, { data: { id: "a1", title: "Chorwacja" } }));
		await updateAlbum("a1", { title: "Chorwacja", coverItemId: "item-1" });
		mockFetch.mockResolvedValue(ok(200, { data: { id: "item-1" } }));
		await removeAlbumItem("a1", "item-1");
		mockFetch.mockResolvedValue(ok(200, { data: { id: "a1", deletedImageIds: ["cf-1"] } }));
		await deleteAlbum("a1");

		expect(mockFetch.mock.calls).toEqual([
			[
				"/api/app/albums/a1/items",
				{
					method: "POST",
					headers: JSON_HEADERS,
					body: JSON.stringify({ kind: "post_photo", refs: ["cf-9"] }),
				},
			],
			[
				"/api/app/albums/a1",
				{
					method: "PATCH",
					headers: JSON_HEADERS,
					body: JSON.stringify({ title: "Chorwacja", coverItemId: "item-1" }),
				},
			],
			["/api/app/albums/a1/items/item-1", { method: "DELETE" }],
			["/api/app/albums/a1", { method: "DELETE" }],
		]);
	});
});
