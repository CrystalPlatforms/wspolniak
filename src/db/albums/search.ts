// SPDX-License-Identifier: AGPL-3.0-or-later
import { desc, eq, ilike, or } from "drizzle-orm";
import { users } from "@/db/identity/table";
import { getDb } from "@/db/setup";
import { rankSearchResults, tokenizeSearchQuery } from "@/lib/search";
import { albums } from "./table";

export interface AlbumMatch {
	id: string;
	title: string;
	creatorName: string;
	createdAt: Date;
}

/**
 * Keyword search po albumach: kandydaci to ILIKE po tytule LUB nazwie twórcy
 * (bez LIMIT — szukamy po całym archiwum), ranking (remis → nowszy), same metadane.
 */
export async function searchAlbums(query: string, limit: number): Promise<AlbumMatch[]> {
	if (limit <= 0) return [];
	const tokens = tokenizeSearchQuery(query);
	if (tokens.length === 0) return [];

	const rows = await getDb()
		.select({
			id: albums.id,
			title: albums.title,
			creatorName: users.name,
			createdAt: albums.createdAt,
		})
		.from(albums)
		.leftJoin(users, eq(albums.creatorId, users.id))
		.where(
			or(
				...tokens.map((token) =>
					or(ilike(albums.title, `%${token}%`), ilike(users.name, `%${token}%`)),
				),
			),
		)
		.orderBy(desc(albums.createdAt));
	const matches: AlbumMatch[] = rows.map((row) => ({
		...row,
		creatorName: row.creatorName ?? "",
	}));

	return rankSearchResults(matches, tokens, limit, (album) => [album.title, album.creatorName]);
}
