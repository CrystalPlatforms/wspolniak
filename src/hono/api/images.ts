// SPDX-License-Identifier: AGPL-3.0-or-later

import { AppError } from "@/core/errors";
import { createAuthedApi } from "@/hono/factory";
import { parseJson } from "@/hono/http";
import { getImageUrl } from "@/images/client";
import { cloudflareImagesFromEnv, createDirectUploadUrlBatch } from "@/images/cloudflare";
import { batchUploadUrlSchema } from "@/images/schema";
import { contentDispositionAttachment } from "@/lib/content-disposition";

const imagesEndpoint = createAuthedApi();

// Batch (issue #95): jeden request zwraca N par {cfImageId, uploadURL} zamiast N round-tripów.
imagesEndpoint.post("/upload-urls", async (c) => {
	const { count } = await parseJson(c, batchUploadUrlSchema, { error: "Invalid count" });

	const data = await createDirectUploadUrlBatch(cloudflareImagesFromEnv(c.env), count);

	return c.json({ data });
});

// GET /:cfImageId/download — pobieranie pojedynczego zdjęcia (#225): proxy z
// imagedelivery.net z nagłówkiem attachment (nagłówków dostawczych Cloudflare
// Images nie da się nadpisać). Po sesji — prywatne zdjęcia rodzinne. WebView
// wrappera łapie to przez DownloadListener; przeglądarka dostaje plik normalnie
// dzięki attachment.
imagesEndpoint.get("/:cfImageId/download", async (c) => {
	const cfImageId = c.req.param("cfImageId");
	const upstream = await fetch(
		getImageUrl({
			accountHash: c.env.CLOUDFLARE_IMAGES_ACCOUNT_HASH,
			cfImageId,
			variant: "public",
		}),
	);
	if (!upstream.ok || !upstream.body) {
		throw new AppError("Image not found", upstream.status === 404 ? 404 : 502);
	}

	const headers = new Headers();
	headers.set(
		"Content-Disposition",
		contentDispositionAttachment(c.req.query("name") ?? `wspolniak-${cfImageId}.jpg`),
	);
	const type = upstream.headers.get("content-type");
	if (type) headers.set("Content-Type", type);
	const length = upstream.headers.get("content-length");
	if (length) headers.set("Content-Length", length);
	return new Response(upstream.body, { status: 200, headers });
});

export default imagesEndpoint;
