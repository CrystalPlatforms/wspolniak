// SPDX-License-Identifier: AGPL-3.0-or-later
import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { users } from "@/db/identity/table";
import { posts } from "@/db/posts/table";
import { getDb } from "@/db/setup";
import { rankSearchResults, tokenizeSearchQuery } from "@/lib/search";
import { comments } from "./table";

export interface CommentMatch {
	id: string;
	/** Post, w którym siedzi komentarz — link wyniku prowadzi do posta. */
	postId: string;
	body: string;
	authorName: string;
	createdAt: Date;
}

/**
 * Keyword search po komentarzach: kandydaci to nieusunięte komentarze nieusuniętych
 * postów (wynik linkuje do posta — usunięty dawałby 404) pasujący ILIKE po treści
 * LUB nazwie autora (bez LIMIT — szukamy po całym archiwum); ranking (remis → nowszy),
 * same metadane. Bez intencji chronologicznej — to feature postów.
 */
export async function searchComments(query: string, limit: number): Promise<CommentMatch[]> {
	if (limit <= 0) return [];
	const tokens = tokenizeSearchQuery(query);
	if (tokens.length === 0) return [];

	const rows = await getDb()
		.select({
			id: comments.id,
			postId: comments.postId,
			body: comments.body,
			authorName: users.name,
			createdAt: comments.createdAt,
		})
		.from(comments)
		.innerJoin(users, eq(comments.authorId, users.id))
		.innerJoin(posts, eq(comments.postId, posts.id))
		.where(
			and(
				isNull(comments.deletedAt),
				isNull(posts.deletedAt),
				or(
					...tokens.map((token) =>
						or(ilike(comments.body, `%${token}%`), ilike(users.name, `%${token}%`)),
					),
				),
			),
		)
		.orderBy(desc(comments.createdAt));
	const matches: CommentMatch[] = rows.map((row) => ({
		...row,
		authorName: row.authorName ?? "",
	}));

	return rankSearchResults(matches, tokens, limit, (comment) => [comment.body, comment.authorName]);
}
