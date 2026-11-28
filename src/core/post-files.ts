// SPDX-License-Identifier: AGPL-3.0-or-later
import { AppError } from "@/core/errors";
import {
	attachPostFiles,
	deletePostFilesByPost,
	detachRemovedPostFiles,
	listPostFilesByKeys,
} from "@/db/post-files/queries";
import {
	MAX_POST_FILE_BYTES,
	MAX_POST_FILE_MB,
	MAX_POST_FILE_NAME_LENGTH,
	type PostFileMeta,
} from "@/db/post-files/schema";

/**
 * Storage załączników postów (#243) nad R2: bajty idą do bucketa POST_FILES pod
 * gołym UUID; nazwa/typ lecą w metadanych obiektu. Orphan uploady (upload bez
 * attacha) są tolerowane świadomie — bez crona sprzątającego (YAGNI, PRD #240).
 */

/** Kształt "pliku" z multipartu FormData (workerd: File z arrayBuffer/size/name). */
export function isFileLike(value: FormDataEntryValue | null): value is File {
	return (
		typeof value === "object" &&
		value !== null &&
		"arrayBuffer" in value &&
		"size" in value &&
		"name" in value
	);
}

/**
 * Upload JEDNEGO pliku do R2 (#243): limit rozmiaru i blokadę wideo pilnuje
 * serwer (nie ufamy klientowi), klucz = świeży UUID. Zwraca metadane do
 * odesłania klientowi — dokładnie ten kształt idzie potem do attachu.
 */
export async function uploadPostFile(bucket: R2Bucket, file: File): Promise<PostFileMeta> {
	const mimeType = file.type || "application/octet-stream";
	if (file.size > MAX_POST_FILE_BYTES) {
		throw new AppError(`Plik "${file.name}" przekracza limit ${MAX_POST_FILE_MB} MB`, 400);
	}
	if (mimeType.startsWith("video/")) {
		throw new AppError(`Plik "${file.name}" — pliki wideo nie są obsługiwane`, 400);
	}
	const key = crypto.randomUUID();
	const name = (file.name || "plik").slice(0, MAX_POST_FILE_NAME_LENGTH);
	await bucket.put(key, file, {
		httpMetadata: { contentType: mimeType },
		customMetadata: { name },
	});
	return { key, name, size: file.size, mimeType };
}

/**
 * Weryfikuje, że klucze z uploadu naprawdę istnieją w buckecie (attach po key
 * nie może wskazywać na powietrze — nieznany klucz = 400). Wylicza head równolegle.
 */
export async function verifyPostFileKeys(bucket: R2Bucket, keys: string[]): Promise<void> {
	const heads = await Promise.all(keys.map((key) => bucket.head(key)));
	if (heads.some((head) => !head)) {
		throw new AppError("Plik nie został znaleziony — spróbuj wysłać go ponownie", 400);
	}
}

/** Kasuje obiekty z R2 (po usunięciu wierszy). Pojedyncza porażka wywala całość. */
async function deletePostFileObjects(bucket: R2Bucket, keys: string[]): Promise<void> {
	await Promise.all(keys.map((key) => bucket.delete(key)));
}

/**
 * Sync plików posta przy edycji (#243): lista `desired` to PEŁNA docelowa
 * lista (istniejące zostawione + nowe po uploadzie). Klucze cudze (przyczepione
 * do innego posta) → 400; nieznane → 400 (head); brakujące na liście → usunięte
 * z bazy i z R2 od razu.
 */
export async function syncPostFiles(
	bucket: R2Bucket,
	postId: string,
	desired: PostFileMeta[],
): Promise<void> {
	const desiredKeys = desired.map((file) => file.key);
	if (new Set(desiredKeys).size !== desiredKeys.length) {
		throw new AppError("Ten sam plik jest przyczepiony dwukrotnie", 400);
	}

	const existing = await listPostFilesByKeys(desiredKeys);
	const foreign = existing.find((row) => row.postId !== postId);
	if (foreign) {
		throw new AppError("Plik jest już przyczepiony do innego posta", 400);
	}

	const ownKeys = new Set(existing.filter((row) => row.postId === postId).map((row) => row.key));
	const fresh = desired.filter((file) => !ownKeys.has(file.key));
	await verifyPostFileKeys(
		bucket,
		fresh.map((file) => file.key),
	);

	if (fresh.length > 0) await attachPostFiles(postId, fresh);
	const removedKeys = await detachRemovedPostFiles(postId, desiredKeys);
	await deletePostFileObjects(bucket, removedKeys);
}

/**
 * Cleanup przy usuwaniu posta (#243): wiersze z bazy, potem obiekty z R2.
 * Post jest soft-delete bez ścieżki restore, więc natychmiastowe kasowanie
 * obiektów jest bezpieczne (decyzja PRD #240).
 */
export async function purgePostFiles(bucket: R2Bucket, postId: string): Promise<void> {
	const keys = await deletePostFilesByPost(postId);
	await deletePostFileObjects(bucket, keys);
}
