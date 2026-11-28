// SPDX-License-Identifier: AGPL-3.0-or-later
const CF_IMAGES_API = "https://api.cloudflare.com/client/v4/accounts";

export interface CloudflareImagesCredentials {
	accountId: string;
	apiToken: string;
}

/** Jedno miejsce mapowania kluczy env Workera na poświadczenia Cloudflare Images. */
export function cloudflareImagesFromEnv(env: {
	CLOUDFLARE_ACCOUNT_ID: string;
	CLOUDFLARE_IMAGES_API_TOKEN: string;
}): CloudflareImagesCredentials {
	return {
		accountId: env.CLOUDFLARE_ACCOUNT_ID,
		apiToken: env.CLOUDFLARE_IMAGES_API_TOKEN,
	};
}

export interface DirectUploadUrl {
	cfImageId: string;
	uploadURL: string;
}

async function cfImagesRequest(
	credentials: CloudflareImagesCredentials,
	path: string,
	method: "POST" | "DELETE",
	tolerate404 = false,
): Promise<Response> {
	const response = await fetch(`${CF_IMAGES_API}/${credentials.accountId}/images/${path}`, {
		method,
		headers: { Authorization: `Bearer ${credentials.apiToken}` },
	});
	if (response.status === 404 && tolerate404) return response;
	if (!response.ok) {
		throw new Error(`Cloudflare Images API error: ${response.status}`);
	}
	return response;
}

/**
 * `count` par `{cfImageId, uploadURL}` do uploadu z przeglądarki, pobierane równolegle.
 * `count <= 0` → `[]` bez wywołania API; błąd dowolnej pary odrzuca całość.
 */
export async function createDirectUploadUrlBatch(
	credentials: CloudflareImagesCredentials,
	count: number,
): Promise<DirectUploadUrl[]> {
	if (count <= 0) return [];
	return Promise.all(
		Array.from({ length: count }, async () => {
			const response = await cfImagesRequest(credentials, "v2/direct_upload", "POST");
			const data = (await response.json()) as { result: { id: string; uploadURL: string } };
			return { cfImageId: data.result.id, uploadURL: data.result.uploadURL };
		}),
	);
}

/** Usuwa zdjęcia równolegle. Brak zdjęcia w Cloudflare (404) nie jest błędem — cel i tak osiągnięty. */
export async function deleteCfImages(
	credentials: CloudflareImagesCredentials,
	cfImageIds: string[],
): Promise<void> {
	await Promise.all(
		cfImageIds.map((cfImageId) => cfImagesRequest(credentials, `v1/${cfImageId}`, "DELETE", true)),
	);
}
