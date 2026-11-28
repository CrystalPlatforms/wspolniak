// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { eq } from "drizzle-orm";
import { postImages, posts } from "@/db/posts/table";
import { seedPost, seedRow, seedUser, setupTestDb, testDb } from "@/test/db";
import {
	addAlbumItems,
	createAlbum,
	deleteAlbum,
	deleteAlbumItemsByRefs,
	getAlbumById,
	getNewestAlbumCreatedAt,
	listAddableAlbums,
	listAlbums,
	removeAlbumItem,
	renameAlbum,
	setAlbumCover,
} from "./queries";
import type { AlbumItemKind } from "./schema";
import { albumItems, albums } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const BASE = new Date("2026-08-27T10:00:00.000Z");

function seedAlbum(
	id: string,
	overrides: {
		creatorId?: string;
		title?: string;
		coverItemId?: string | null;
		createdAt?: Date;
	} = {},
) {
	return seedRow(albums, {
		id,
		creatorId: "u1",
		title: "Wakacje",
		coverItemId: null,
		createdAt: BASE,
		...overrides,
	});
}

/** Element albumu dodany `position` ms po BASE — kolejność dodawania bez kolumny position. */
function seedItem(
	albumId: string,
	ref: string,
	position: number,
	overrides: { id?: string; kind?: AlbumItemKind } = {},
) {
	return seedRow(albumItems, {
		id: overrides.id ?? `item-${albumId}-${ref}`,
		albumId,
		kind: overrides.kind ?? "own_image",
		ref,
		createdAt: new Date(BASE.getTime() + position),
	});
}

function refsOf(items: { ref: string }[]) {
	return items.map((item) => item.ref);
}

describe("createAlbum", () => {
	it("stores the album and one own_image item per photo, in the order of photoIds", async () => {
		const { album, items } = await createAlbum({
			creatorId: "u1",
			title: "Wakacje",
			photoIds: ["cf-1", "cf-2"],
		});

		expect(album).toMatchObject({ creatorId: "u1", title: "Wakacje", coverItemId: null });
		expect(items.map((item) => [item.albumId, item.kind, item.ref])).toEqual([
			[album.id, "own_image", "cf-1"],
			[album.id, "own_image", "cf-2"],
		]);
		// Multi-row insert dostaje jedno now() dla wszystkich wierszy — porządek dodawania
		// trzyma rosnące created_at (baza + i ms).
		expect(items[0]?.createdAt.getTime()).toBeLessThan(items[1]?.createdAt.getTime() ?? 0);
		expect(refsOf((await getAlbumById(album.id))?.items ?? [])).toEqual(["cf-1", "cf-2"]);
	});

	it("creates an album without items when the photo list is empty", async () => {
		const { album, items } = await createAlbum({ creatorId: "u1", title: "Pusty", photoIds: [] });

		expect(items).toEqual([]);
		expect(await getAlbumById(album.id)).toMatchObject({ title: "Pusty", items: [] });
	});

	it("never writes a post — an album is not feed content (boundary #170)", async () => {
		await createAlbum({ creatorId: "u1", title: "Wakacje", photoIds: ["cf-1"] });

		expect(await testDb().select().from(posts)).toEqual([]);
	});
});

describe("addAlbumItems", () => {
	it("appends the refs in order with the requested kind, after the existing items", async () => {
		const album = await seedAlbum("album-1");
		await seedItem(album.id, "cf-1", 0);
		await seedItem(album.id, "cf-2", 1);

		const added = await addAlbumItems({
			albumId: album.id,
			kind: "post_photo",
			refs: ["cf-9", "cf-8"],
		});

		expect(added.map((item) => [item.kind, item.ref])).toEqual([
			["post_photo", "cf-9"],
			["post_photo", "cf-8"],
		]);
		expect(added[0]?.createdAt.getTime()).toBeLessThan(added[1]?.createdAt.getTime() ?? 0);
		expect(refsOf((await getAlbumById(album.id))?.items ?? [])).toEqual([
			"cf-1",
			"cf-2",
			"cf-9",
			"cf-8",
		]);
	});

	it("silently skips a ref that is already in the album with the same kind", async () => {
		const album = await seedAlbum("album-1");
		await seedItem(album.id, "cf-1", 0);
		await seedItem(album.id, "cf-2", 1, { kind: "post_photo" });

		const added = await addAlbumItems({
			albumId: album.id,
			kind: "own_image",
			refs: ["cf-1", "cf-dup"],
		});

		expect(refsOf(added)).toEqual(["cf-dup"]);
		expect((await itemsOf(album.id)).length).toBe(3);
	});

	it("keeps the same ref apart across kinds (own_image vs post_photo)", async () => {
		const album = await seedAlbum("album-1");
		await seedItem(album.id, "cf-1", 0);

		const added = await addAlbumItems({ albumId: album.id, kind: "post_photo", refs: ["cf-1"] });

		expect(refsOf(added)).toEqual(["cf-1"]);
		expect((await itemsOf(album.id)).map((item) => item.kind)).toEqual(["own_image", "post_photo"]);
	});

	it("rejects a batch that would exceed the cap of 500 items with a 400", async () => {
		const album = await seedAlbum("album-1");
		await testDb()
			.insert(albumItems)
			.values(
				Array.from({ length: 499 }, (_, index) => ({
					id: `bulk-${index}`,
					albumId: album.id,
					kind: "own_image",
					ref: `cf-${index}`,
				})),
			);

		await expect(
			addAlbumItems({ albumId: album.id, kind: "own_image", refs: ["cf-a", "cf-b"] }),
		).rejects.toMatchObject({
			name: "AppError",
			status: 400,
			message: "Limit albumu to 500 elementów",
		});
		expect((await itemsOf(album.id)).length).toBe(499);
	});

	it("accepts the batch that fills the album up to exactly 500 items", async () => {
		const album = await seedAlbum("album-1");
		await testDb()
			.insert(albumItems)
			.values(
				Array.from({ length: 499 }, (_, index) => ({
					id: `bulk-${index}`,
					albumId: album.id,
					kind: "own_image",
					ref: `cf-${index}`,
				})),
			);

		const added = await addAlbumItems({ albumId: album.id, kind: "own_image", refs: ["cf-new"] });

		expect(refsOf(added)).toEqual(["cf-new"]);
		expect((await itemsOf(album.id)).length).toBe(500);
	});
});

describe("listAddableAlbums", () => {
	it("gives a member only their own albums, newest first, as id + title", async () => {
		const me = await seedUser({ name: "Tomek" });
		const other = await seedUser({ name: "Ania" });
		await seedAlbum("mine-old", { creatorId: me.id, title: "Stary", createdAt: BASE });
		await seedAlbum("mine-new", {
			creatorId: me.id,
			title: "Nowy",
			createdAt: new Date(BASE.getTime() + 1000),
		});
		await seedAlbum("theirs", { creatorId: other.id, title: "Cudzy" });

		expect(await listAddableAlbums({ userId: me.id, isAdmin: false })).toEqual([
			{ id: "mine-new", title: "Nowy" },
			{ id: "mine-old", title: "Stary" },
		]);
	});

	it("gives an admin every album", async () => {
		const admin = await seedUser({ name: "Admin", role: "admin" });
		const other = await seedUser({ name: "Ania" });
		await seedAlbum("theirs", { creatorId: other.id, title: "Cudzy" });
		await seedAlbum("mine", { creatorId: admin.id, title: "Mój" });

		const result = await listAddableAlbums({ userId: admin.id, isAdmin: true });

		expect(result.map((album) => album.id).sort()).toEqual(["mine", "theirs"]);
	});
});

describe("getNewestAlbumCreatedAt", () => {
	it("returns null when there are no albums", async () => {
		expect(await getNewestAlbumCreatedAt()).toBeNull();
	});

	it("returns the createdAt of the newest album", async () => {
		await seedAlbum("old", { createdAt: new Date(BASE.getTime() - 5000) });
		const newest = new Date(BASE.getTime() + 5000);
		await seedAlbum("new", { createdAt: newest });

		expect(await getNewestAlbumCreatedAt()).toEqual(newest);
	});
});

describe("listAlbums", () => {
	it("returns tiles newest-first with the photo count and the first photo as cover", async () => {
		const newer = await seedAlbum("album-new", { title: "Nowszy", createdAt: BASE });
		const older = await seedAlbum("album-old", {
			title: "Starszy",
			createdAt: new Date(BASE.getTime() - 1000),
		});
		await seedItem(newer.id, "cf-1", 0);
		await seedItem(newer.id, "cf-2", 1);
		await seedItem(older.id, "cf-3", 0);

		expect(await listAlbums()).toEqual([
			{ id: "album-new", title: "Nowszy", creatorId: "u1", photoCount: 2, coverImageId: "cf-1" },
			{ id: "album-old", title: "Starszy", creatorId: "u1", photoCount: 1, coverImageId: "cf-3" },
		]);
	});

	it("uses the manually chosen cover and falls back to the first photo when that item is gone", async () => {
		const chosen = await seedAlbum("album-cover", { coverItemId: "item-album-cover-cf-2" });
		await seedItem(chosen.id, "cf-1", 0);
		await seedItem(chosen.id, "cf-2", 1);
		const ghost = await seedAlbum("album-ghost", { coverItemId: "item-gone" });
		await seedItem(ghost.id, "cf-9", 0);

		expect((await listAlbums()).map((tile) => [tile.id, tile.coverImageId])).toEqual([
			["album-cover", "cf-2"],
			["album-ghost", "cf-9"],
		]);
	});

	it("returns an empty array when there are no albums and an empty tile for an album without items", async () => {
		expect(await listAlbums()).toEqual([]);

		await seedAlbum("album-empty");

		expect(await listAlbums()).toEqual([
			{ id: "album-empty", title: "Wakacje", creatorId: "u1", photoCount: 0, coverImageId: null },
		]);
	});
});

async function itemsOf(albumId: string) {
	return testDb()
		.select()
		.from(albumItems)
		.where(eq(albumItems.albumId, albumId))
		.orderBy(albumItems.createdAt);
}

describe("getAlbumById", () => {
	it("returns the album with its items in add order", async () => {
		const album = await seedAlbum("album-1");
		await seedItem(album.id, "cf-2", 5);
		await seedItem(album.id, "cf-1", 0);
		await seedItem("album-2", "cf-other", 1);

		const detail = await getAlbumById(album.id);

		expect(detail).toMatchObject({ id: "album-1", title: "Wakacje", creatorId: "u1" });
		expect(refsOf(detail?.items ?? [])).toEqual(["cf-1", "cf-2"]);
	});

	it("returns null when the album does not exist", async () => {
		expect(await getAlbumById("missing")).toBeNull();
	});
});

describe("renameAlbum", () => {
	it("stores the new title and returns the updated album", async () => {
		const album = await seedAlbum("album-1");

		const updated = await renameAlbum(album.id, "Nowa nazwa");

		expect(updated).toMatchObject({ id: "album-1", title: "Nowa nazwa" });
		expect((await getAlbumById(album.id))?.title).toBe("Nowa nazwa");
	});

	it("returns null and changes nothing when the album does not exist", async () => {
		expect(await renameAlbum("missing", "Cokolwiek")).toBeNull();
	});
});

describe("setAlbumCover", () => {
	it("points coverItemId at the chosen item", async () => {
		const album = await seedAlbum("album-1");
		const cover = await seedItem(album.id, "cf-2", 1);

		const updated = await setAlbumCover(album.id, cover.id);

		expect(updated?.coverItemId).toBe(cover.id);
		expect((await getAlbumById(album.id))?.coverItemId).toBe(cover.id);
	});

	it("returns null when the album does not exist", async () => {
		expect(await setAlbumCover("missing", "item-cf-1")).toBeNull();
	});
});

describe("removeAlbumItem", () => {
	it("removes the item from the album and leaves the borrowed source photo in its post", async () => {
		const album = await seedAlbum("album-1");
		const { post } = await seedPost({ cfImageIds: ["cf-borrowed"] });
		const borrowed = await seedItem(album.id, "cf-borrowed", 0, { kind: "post_photo" });

		const removed = await removeAlbumItem(album.id, borrowed.id);

		expect(removed).toEqual(borrowed);
		expect(await itemsOf(album.id)).toEqual([]);
		const source = await testDb().select().from(posts).where(eq(posts.id, post.id));
		expect(source[0]?.deletedAt).toBeNull();
		const sourceImages = await testDb()
			.select()
			.from(postImages)
			.where(eq(postImages.postId, post.id));
		expect(sourceImages.map((image) => image.cfImageId)).toEqual(["cf-borrowed"]);
	});

	it("clears the cover pointer when the removed item was the cover", async () => {
		const album = await seedAlbum("album-1", { coverItemId: "item-album-1-cf-cover" });
		await seedItem(album.id, "cf-cover", 0);
		await seedItem(album.id, "cf-other", 1);

		await removeAlbumItem(album.id, "item-album-1-cf-cover");

		expect((await getAlbumById(album.id))?.coverItemId).toBeNull();
	});

	it("keeps the cover pointer when another item is removed", async () => {
		const album = await seedAlbum("album-1", { coverItemId: "item-album-1-cf-cover" });
		await seedItem(album.id, "cf-cover", 0);
		await seedItem(album.id, "cf-other", 1);

		await removeAlbumItem(album.id, "item-album-1-cf-other");

		expect((await getAlbumById(album.id))?.coverItemId).toBe("item-album-1-cf-cover");
	});

	it("returns null for an item that is not in this album and leaves it where it is", async () => {
		const album = await seedAlbum("album-1");
		const other = await seedAlbum("album-2");
		const foreign = await seedItem(other.id, "cf-foreign", 0);

		expect(await removeAlbumItem(album.id, foreign.id)).toBeNull();
		expect(await itemsOf(other.id)).toEqual([foreign]);
	});
});

describe("deleteAlbum", () => {
	it("returns exactly the own-upload image ids and removes the items and the album", async () => {
		const album = await seedAlbum("album-1");
		await seedItem(album.id, "cf-own-1", 0);
		await seedItem(album.id, "cf-borrowed", 1, { kind: "post_photo" });
		await seedItem(album.id, "cf-own-2", 2);
		const kept = await seedAlbum("album-2");
		const keptItem = await seedItem(kept.id, "cf-keep", 0);

		const ownImageIds = await deleteAlbum(album.id);

		expect(ownImageIds).toEqual(["cf-own-1", "cf-own-2"]);
		expect(await getAlbumById(album.id)).toBeNull();
		expect(await itemsOf(album.id)).toEqual([]);
		expect(await itemsOf(kept.id)).toEqual([keptItem]);
	});

	it("returns an empty list for an album without own uploads", async () => {
		const album = await seedAlbum("album-1");
		await seedItem(album.id, "cf-borrowed", 0, { kind: "post_photo" });

		expect(await deleteAlbum(album.id)).toEqual([]);
		expect(await albumCount()).toBe(0);
	});

	it("returns null when the album does not exist", async () => {
		expect(await deleteAlbum("missing")).toBeNull();
	});
});

async function albumCount() {
	return (await testDb().select().from(albums)).length;
}

describe("deleteAlbumItemsByRefs", () => {
	it("removes only the items matching both the kind and the refs, and resets covers pointing at them", async () => {
		const coverAlbum = await seedAlbum("album-cover", { coverItemId: "item-album-cover-cf-1" });
		await seedItem(coverAlbum.id, "cf-1", 0, { kind: "post_photo" });
		await seedItem(coverAlbum.id, "cf-2", 1, { kind: "post_photo" });
		const own = await seedAlbum("album-own", { coverItemId: "item-album-own-cf-1" });
		await seedItem(own.id, "cf-1", 0, { kind: "own_image" });
		await seedItem(own.id, "cf-3", 1, { kind: "post_photo" });

		const count = await deleteAlbumItemsByRefs({ kind: "post_photo", refs: ["cf-1", "cf-2"] });

		expect(count).toBe(2);
		expect(refsOf(await itemsOf(coverAlbum.id))).toEqual([]);
		expect((await getAlbumById(coverAlbum.id))?.coverItemId).toBeNull();
		expect(refsOf(await itemsOf(own.id))).toEqual(["cf-1", "cf-3"]);
		expect((await getAlbumById(own.id))?.coverItemId).toBe("item-album-own-cf-1");
	});

	it("is a no-op for an empty ref list", async () => {
		const album = await seedAlbum("album-1");
		const item = await seedItem(album.id, "cf-1", 0);

		expect(await deleteAlbumItemsByRefs({ kind: "own_image", refs: [] })).toBe(0);
		expect(await itemsOf(album.id)).toEqual([item]);
	});
});
