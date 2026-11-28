// SPDX-License-Identifier: AGPL-3.0-or-later
import type { InferSelectModel } from "drizzle-orm";
import { and, desc, eq } from "drizzle-orm";
import { firstRow } from "@/db/rows";
import { getDb } from "@/db/setup";
import { bookmarks } from "./table";

type Bookmark = InferSelectModel<typeof bookmarks>;

interface CreateBookmarkInput {
	userId: string;
	postId: string;
}

// Idempotentny zapis posta do Biblioteki. Zwraca utworzony wiersz albo null,
// gdy zakładka już istniała (ON CONFLICT DO NOTHING).
export async function createBookmark(input: CreateBookmarkInput): Promise<Bookmark | null> {
	const rows = await getDb()
		.insert(bookmarks)
		.values({
			id: crypto.randomUUID(),
			userId: input.userId,
			postId: input.postId,
		})
		.onConflictDoNothing()
		.returning();

	return firstRow(rows);
}

// Lista zakładek usera posortowana od najnowszej (created_at DESC).
export async function listBookmarksForUser(userId: string): Promise<Bookmark[]> {
	return getDb()
		.select()
		.from(bookmarks)
		.where(eq(bookmarks.userId, userId))
		.orderBy(desc(bookmarks.createdAt));
}

// Usuwa zakładkę; null, gdy jej nie było. Scope zawsze ograniczony do userId wywołującego.
export async function deleteBookmark(userId: string, postId: string): Promise<Bookmark | null> {
	const rows = await getDb()
		.delete(bookmarks)
		.where(and(eq(bookmarks.userId, userId), eq(bookmarks.postId, postId)))
		.returning();

	return firstRow(rows);
}

// Kaskadowe czyszczenie zakładek wszystkich użytkowników dla usuniętego posta.
// Wywoływane przy usuwaniu posta (#131) — tabela bookmarks nie ma FK (konwencja),
// więc znikanie zakładek zapewnia ten jawny handler zamiast ON DELETE CASCADE.
export async function deleteBookmarksByPost(postId: string): Promise<void> {
	await getDb().delete(bookmarks).where(eq(bookmarks.postId, postId));
}
