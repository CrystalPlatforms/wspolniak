// SPDX-License-Identifier: AGPL-3.0-or-later
import { downloadZip } from "client-zip";
import { albumZipFilename } from "@/core/album-downloads";
import { canManageAlbum } from "@/core/authorization";
import {
	addAlbumItems,
	addAlbumItemsSchema,
	createAlbum,
	createAlbumSchema,
	deleteAlbum,
	getAlbumById,
	getNewestAlbumCreatedAt,
	listAddableAlbums,
	listAlbums,
	removeAlbumItem,
	renameAlbum,
	setAlbumCover,
	updateAlbumSchema,
} from "@/db/albums";
import { createAuthedApi } from "@/hono/factory";
import { forbidden, orNotFound, parseJson } from "@/hono/http";
import { getImageUrl } from "@/images/client";
import { cloudflareImagesFromEnv, deleteCfImages } from "@/images/cloudflare";
import { contentDispositionAttachment } from "@/lib/content-disposition";

const albumsEndpoint = createAuthedApi();

// POST /albums — tytuł + ≥1 własne zdjęcie (cfImageId po uploadzie po stronie klienta).
albumsEndpoint.post("/", async (c) => {
	const user = c.get("user");
	const data = await parseJson(c, createAlbumSchema);

	const { album, items } = await createAlbum({
		creatorId: user.userId,
		title: data.title,
		photoIds: data.photoIds,
	});

	return c.json(
		{
			data: {
				id: album.id,
				title: album.title,
				creatorId: album.creatorId,
				createdAt: album.createdAt,
				photoCount: items.length,
			},
		},
		201,
	);
});

// GET /albums?addable=1 — albumy do wyboru w dialogu „Dodaj do albumu" (sesja):
// członek dostaje własne, admin wszystkie. Bez parametru → pełna lista.
albumsEndpoint.get("/", async (c) => {
	if (c.req.query("addable") === "1") {
		const user = c.get("user");
		const albums = await listAddableAlbums({
			userId: user.userId,
			isAdmin: user.role === "admin",
		});
		return c.json({ data: albums });
	}

	const tiles = await listAlbums();
	return c.json({
		data: tiles,
		meta: { imageAccountHash: c.env.CLOUDFLARE_IMAGES_ACCOUNT_HASH },
	});
});

// GET /albums/newest — createdAt najnowszego albumu; kropka „new" przy pozycji
// nawigacji (#176). Zarejestrowane PRZED /:id — statyczny segment ma pierwszeństwo.
albumsEndpoint.get("/newest", async (c) => {
	const newest = await getNewestAlbumCreatedAt();
	return c.json({ data: { createdAt: newest?.toISOString() ?? null } });
});

// GET /albums/:id — szczegóły albumu + elementy w kolejności dodawania.
albumsEndpoint.get("/:id", async (c) => {
	const detail = await orNotFound(getAlbumById(c.req.param("id")));
	return c.json({
		data: detail,
		meta: { imageAccountHash: c.env.CLOUDFLARE_IMAGES_ACCOUNT_HASH },
	});
});

// POST /albums/:id/items — dokłada elementy do albumu (#171): pożyczone zdjęcia
// z postów (post_photo), wideo (#172, video) albo własne zdjęcia (own_image,
// akcja „Dodaj zdjęcia"). Duplikat (album, kind, ref) — cichy no-op (unique idx).
// Mutacja: tylko twórca albumu albo admin (pełna matryca uprawnień — F4).
albumsEndpoint.post("/:id/items", async (c) => {
	const user = c.get("user");
	const albumId = c.req.param("id");

	const detail = await orNotFound(getAlbumById(albumId));
	if (!canManageAlbum(user, detail)) {
		throw forbidden();
	}

	const data = await parseJson(c, addAlbumItemsSchema);

	const added = await addAlbumItems({
		albumId,
		kind: data.kind,
		refs: data.refs,
	});

	return c.json({ data: { added: added.length } }, 201);
});

// PATCH /albums/:id — zmiana nazwy i/lub ręcznej okładki (#173). Mutacja dla
// twórcy albo admina. Okładka musi wskazywać ZDJĘCIE z TEGO albumu (wideo i
// elementy cudzych albumów → 400); walidacja na warstwie API, zapis w domenie.
albumsEndpoint.patch("/:id", async (c) => {
	const user = c.get("user");
	const albumId = c.req.param("id");

	const detail = await orNotFound(getAlbumById(albumId));
	if (!canManageAlbum(user, detail)) {
		throw forbidden();
	}

	const data = await parseJson(c, updateAlbumSchema);

	const { title, coverItemId } = data;

	if (coverItemId !== undefined) {
		const coverItem = detail.items.find((item) => item.id === coverItemId);
		if (!coverItem || coverItem.kind === "video") {
			return c.json({ error: "Okładka musi być zdjęciem z tego albumu" }, 400);
		}
	}

	if (title !== undefined) {
		await renameAlbum(albumId, title);
	}
	if (coverItemId !== undefined) {
		await setAlbumCover(albumId, coverItemId);
	}

	return c.json({ data: { id: albumId, title: title ?? detail.title } });
});

// DELETE /albums/:id — usuwa album (#173). Zdjęcia WŁASNE (own_image) są
// kasowane z Cloudflare Images (wzorzec z video.ts: zasób zewnętrzny PRZED
// bazą, żeby awaria CF nie zostawiała leaku); pożyczone elementy (post_photo,
// video) NIE są ruszane — feed bezpieczny. Response zawiera listę usuniętych
// cfImageId (weryfikacja HITL w dashboardzie CF).
albumsEndpoint.delete("/:id", async (c) => {
	const user = c.get("user");
	const albumId = c.req.param("id");

	const detail = await orNotFound(getAlbumById(albumId));
	if (!canManageAlbum(user, detail)) {
		throw forbidden();
	}

	// Zdjęcia własne do czyszczenia z CF — refy zbieramy z już pobranych elementów.
	const ownImageIds = detail.items
		.filter((item) => item.kind === "own_image")
		.map((item) => item.ref);

	await deleteCfImages(cloudflareImagesFromEnv(c.env), ownImageIds);

	const deletedImageIds = (await deleteAlbum(albumId)) ?? [];

	return c.json({ data: { id: albumId, deletedImageIds } });
});

// DELETE /albums/:id/items/:itemId — wyciąga element z albumu (#173) bez
// dotykania źródła: post z tym zdjęciem działa dalej, wideo zostaje
// w bibliotece. Tylko twórca albo admin (matryca uprawnień F4).
albumsEndpoint.delete("/:id/items/:itemId", async (c) => {
	const user = c.get("user");
	const albumId = c.req.param("id");

	const detail = await orNotFound(getAlbumById(albumId));
	if (!canManageAlbum(user, detail)) {
		throw forbidden();
	}

	const removed = await orNotFound(removeAlbumItem(albumId, c.req.param("itemId")));

	return c.json({ data: { id: removed.id } });
});

// GET /albums/:id/photos.zip — streaming ZIP zdjęć (#175): największy wariant
// JPEG („public") z Cloudflare Images, fetchowany LAZILY — zdjęcie leci z CF
// dopiero, gdy writer ZIP-a do niego dochodzi (stała pamięć w Workerze).
// client-zip pakuje metodą store: JPEG jest już skompresowany, CPU ≈ 0.
albumsEndpoint.get("/:id/photos.zip", async (c) => {
	const detail = await orNotFound(getAlbumById(c.req.param("id")));

	const photos = detail.items.filter((item) => item.kind !== "video");
	if (photos.length === 0) {
		return c.json({ error: "Ten album nie ma zdjęć do pobrania" }, 404);
	}

	const accountHash = c.env.CLOUDFLARE_IMAGES_ACCOUNT_HASH;
	async function* zipEntries() {
		for (const [index, photo] of photos.entries()) {
			const url = getImageUrl({ accountHash, cfImageId: photo.ref, variant: "public" });
			const res = await fetch(url);
			// Zdjęcie zniknęło z CF między odczytem a pobraniem → pomiń, nie psuj ZIP-a.
			if (!res.ok || !res.body) continue;
			yield { name: `zdjecie-${String(index + 1).padStart(3, "0")}.jpg`, input: res.body };
		}
	}

	const zip = downloadZip(zipEntries());
	return new Response(zip.body, {
		headers: {
			"Content-Type": "application/zip",
			"Content-Disposition": contentDispositionAttachment(albumZipFilename(detail.title)),
		},
	});
});

export default albumsEndpoint;
