// SPDX-License-Identifier: AGPL-3.0-or-later
import type { InferSelectModel } from "drizzle-orm";
import { and, asc, count, desc, eq, gte, inArray, isNull, not, sql } from "drizzle-orm";
import { users } from "@/db/identity/table";
import { firstRow, requireRow } from "@/db/rows";
import { getDb } from "@/db/setup";
import { utcDayStart } from "@/lib/time";
import type { PostLocationPayload, PostPollPayload, PostVideoEntry } from "./schema";
import { postImages, posts } from "./table";

export type Post = InferSelectModel<typeof posts>;
type PostImage = InferSelectModel<typeof postImages>;

interface CreatePostInput {
	authorId: string;
	description: string | null;
	cfImageIds?: string[];
	videos?: PostVideoEntry[];
	/** Ankieta ustawialna TYLKO przy tworzeniu (#241) — update pole ignoruje. */
	poll?: PostPollPayload | null;
	/** Lokalizacja (#242) — opcjonalna, edytowalna przy edycji. */
	location?: PostLocationPayload | null;
}

export async function createPost(input: CreatePostInput) {
	const {
		authorId,
		description,
		cfImageIds = [],
		videos = [],
		poll = null,
		location = null,
	} = input;
	const db = getDb();

	const postId = crypto.randomUUID();
	const postRows = await db
		.insert(posts)
		.values({ id: postId, authorId, description, videos, poll, location })
		.returning();
	const post = requireRow(postRows, "createPost");

	const images =
		cfImageIds.length > 0
			? await db
					.insert(postImages)
					.values(
						cfImageIds.map((cfImageId, index) => ({
							id: crypto.randomUUID(),
							postId,
							cfImageId,
							displayOrder: index,
						})),
					)
					.returning()
			: [];

	return { post, images };
}

export interface PostWithAuthorAndImages {
	id: string;
	authorId: string;
	description: string | null;
	/** Wideo osadzone w poście — z kolumny JSONB, kolejność = odtwarzanie (#194). */
	videos: PostVideoEntry[];
	/** Ankieta posta (#241) — payload {question, options}; wyniki dokleja enrichPosts. */
	poll: PostPollPayload | null;
	/** Lokalizacja posta (#242) — payload {lat, lng, label?} albo null. */
	location: PostLocationPayload | null;
	createdAt: Date;
	updatedAt: Date;
	author: { id: string; name: string };
	images: PostImage[];
}

type PostJoinRow = {
	post: Post;
	author: { id: string; name: string } | null;
	image: PostImage | null;
};

/** Post + autor + zdjęcia (jeden wiersz na zdjęcie) — wspólny kształt odczytu pełnych postów. */
function postRowsQuery() {
	return getDb()
		.select({ post: posts, author: { id: users.id, name: users.name }, image: postImages })
		.from(posts)
		.leftJoin(users, eq(posts.authorId, users.id))
		.leftJoin(postImages, eq(posts.id, postImages.postId));
}

/** Wiersze joinu (posortowane po display_order zdjęć) → posty w kolejności wystąpienia, zdjęcia w wierszu posta. */
function aggregatePostRows(rows: PostJoinRow[]): PostWithAuthorAndImages[] {
	const postsMap = new Map<string, PostWithAuthorAndImages>();

	for (const row of rows) {
		const existing = postsMap.get(row.post.id);
		if (existing) {
			if (row.image) existing.images.push(row.image);
		} else {
			postsMap.set(row.post.id, {
				id: row.post.id,
				authorId: row.post.authorId,
				description: row.post.description,
				videos: row.post.videos,
				poll: row.post.poll,
				location: row.post.location,
				createdAt: row.post.createdAt,
				updatedAt: row.post.updatedAt,
				author: { id: row.author?.id ?? "", name: row.author?.name ?? "" },
				images: row.image ? [row.image] : [],
			});
		}
	}

	return [...postsMap.values()];
}

interface PaginatedPostsInput {
	limit: number;
	cursor?: { createdAt: string; id: string };
	excludeIds?: string[];
}

interface PaginatedPostsResult {
	posts: PostWithAuthorAndImages[];
	nextCursor: { createdAt: string; id: string } | null;
}

export async function listPaginatedPosts(
	input: PaginatedPostsInput,
): Promise<PaginatedPostsResult> {
	const { limit, cursor, excludeIds = [] } = input;

	const conditions = [isNull(posts.deletedAt)];
	if (excludeIds.length > 0) {
		conditions.push(not(inArray(posts.id, excludeIds)));
	}
	if (cursor) {
		// Porównanie porządkowe pary kolumn (Postgres): starszy post, albo ten sam czas i mniejsze id.
		conditions.push(
			sql`(${posts.createdAt}, ${posts.id}) < (${new Date(cursor.createdAt)}, ${cursor.id})`,
		);
	}

	// Krok 1: same id z limitem — limit dotyczy postów, nie wierszy po joinie ze zdjęciami.
	const postIdRows = await getDb()
		.select({ id: posts.id })
		.from(posts)
		.where(and(...conditions))
		.orderBy(desc(posts.createdAt), desc(posts.id))
		.limit(limit + 1);

	const hasMore = postIdRows.length > limit;
	const targetIds = postIdRows.slice(0, limit).map((r) => r.id);

	if (targetIds.length === 0) {
		return { posts: [], nextCursor: null };
	}

	// Krok 2: pełne dane dla wybranych id — filtr usuniętych postów już zadziałał w kroku 1.
	const rows = await postRowsQuery()
		.where(inArray(posts.id, targetIds))
		.orderBy(desc(posts.createdAt), desc(posts.id), asc(postImages.displayOrder));

	const resultPosts = aggregatePostRows(rows);
	const lastPost = resultPosts[resultPosts.length - 1];
	const nextCursor =
		hasMore && lastPost ? { createdAt: lastPost.createdAt.toISOString(), id: lastPost.id } : null;

	return { posts: resultPosts, nextCursor };
}

export async function getPostById(id: string): Promise<PostWithAuthorAndImages | null> {
	const rows = await postRowsQuery()
		.where(and(eq(posts.id, id), isNull(posts.deletedAt)))
		.orderBy(asc(postImages.displayOrder));

	return firstRow(aggregatePostRows(rows));
}

interface UpdatePostInput {
	description?: string | null;
	/** Obecne tylko gdy klient przysłał pole `videos` (PATCH nie nadpisuje inaczej). */
	videos?: PostVideoEntry[];
	/**
	 * Lokalizacja (#242): obiekt = ustaw/zmień, null = usuń, undefined = bez zmian.
	 */
	location?: PostLocationPayload | null;
}

export async function updatePost(id: string, input: UpdatePostInput): Promise<Post | null> {
	const set: {
		description?: string | null;
		videos?: PostVideoEntry[];
		location?: PostLocationPayload | null;
		updatedAt: Date;
	} = {
		updatedAt: new Date(),
	};
	if (input.description !== undefined) set.description = input.description;
	if (input.videos !== undefined) set.videos = input.videos;
	if (input.location !== undefined) set.location = input.location;

	const rows = await getDb()
		.update(posts)
		.set(set)
		.where(and(eq(posts.id, id), isNull(posts.deletedAt)))
		.returning();

	return firstRow(rows);
}

export async function addPostImages(
	postId: string,
	cfImageIds: string[],
	startOrder: number,
): Promise<PostImage[]> {
	if (cfImageIds.length === 0) return [];

	return getDb()
		.insert(postImages)
		.values(
			cfImageIds.map((cfImageId, index) => ({
				id: crypto.randomUUID(),
				postId,
				cfImageId,
				displayOrder: startOrder + index,
			})),
		)
		.returning();
}

export async function deletePostImage(postId: string, imageId: string): Promise<PostImage | null> {
	const rows = await getDb()
		.delete(postImages)
		.where(and(eq(postImages.id, imageId), eq(postImages.postId, postId)))
		.returning();

	return firstRow(rows);
}

export async function reorderPostImages(postId: string, imageIds: string[]): Promise<PostImage[]> {
	if (imageIds.length === 0) return [];

	const db = getDb();
	const results: PostImage[] = [];
	for (const [displayOrder, imageId] of imageIds.entries()) {
		const rows = await db
			.update(postImages)
			.set({ displayOrder })
			.where(and(eq(postImages.id, imageId), eq(postImages.postId, postId)))
			.returning();
		const row = firstRow(rows);
		if (row) results.push(row);
	}
	return results;
}

export async function softDeletePost(id: string): Promise<Post | null> {
	const rows = await getDb()
		.update(posts)
		.set({ deletedAt: new Date() })
		.where(and(eq(posts.id, id), isNull(posts.deletedAt)))
		.returning();

	return firstRow(rows);
}

/** Limit dzienny posta liczy okno od północy UTC — ta sama granica co limit wideo (lib/time). */
export async function countUserPostsToday(userId: string): Promise<number> {
	const rows = await getDb()
		.select({ count: count() })
		.from(posts)
		.where(and(eq(posts.authorId, userId), gte(posts.createdAt, utcDayStart(new Date()))));

	return firstRow(rows)?.count ?? 0;
}

export async function listPostsByIds(ids: string[]): Promise<PostWithAuthorAndImages[]> {
	if (ids.length === 0) return [];
	const rows = await postRowsQuery()
		.where(and(inArray(posts.id, ids), isNull(posts.deletedAt)))
		.orderBy(asc(postImages.displayOrder));

	const aggregated = aggregatePostRows(rows);
	const byId = new Map(aggregated.map((p) => [p.id, p]));
	return ids.flatMap((id) => {
		const post = byId.get(id);
		return post ? [post] : [];
	});
}
