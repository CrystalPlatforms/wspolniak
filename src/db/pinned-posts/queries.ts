// SPDX-License-Identifier: AGPL-3.0-or-later
import type { InferSelectModel } from "drizzle-orm";
import { count, desc, eq } from "drizzle-orm";
import { AppError } from "@/core/errors";
import { firstRow, requireRow } from "@/db/rows";
import { getDb } from "@/db/setup";
import { pinnedPosts } from "./table";

type PinnedPost = InferSelectModel<typeof pinnedPosts>;

const MAX_PINNED_POSTS = 3;

/** Przypina post; już przypięty zostaje przypięty jeden raz. */
export async function pinPost(postId: string): Promise<PinnedPost> {
	const db = getDb();
	const existing = firstRow(
		await db.select().from(pinnedPosts).where(eq(pinnedPosts.postId, postId)).limit(1),
	);
	if (existing) return existing;

	const currentCount = await countPinnedPosts();
	if (currentCount >= MAX_PINNED_POSTS) {
		throw new AppError(`Osiągnięto limit przypiętych postów (${MAX_PINNED_POSTS})`, 422);
	}
	const rows = await db.insert(pinnedPosts).values({ id: crypto.randomUUID(), postId }).returning();

	return requireRow(rows, "pinPost");
}

export async function unpinPost(postId: string): Promise<PinnedPost | null> {
	const rows = await getDb().delete(pinnedPosts).where(eq(pinnedPosts.postId, postId)).returning();

	return firstRow(rows);
}

async function countPinnedPosts(): Promise<number> {
	const rows = await getDb().select({ count: count() }).from(pinnedPosts);

	return firstRow(rows)?.count ?? 0;
}

export async function listPinnedPostIds(): Promise<string[]> {
	const rows = await getDb()
		.select({ postId: pinnedPosts.postId })
		.from(pinnedPosts)
		.orderBy(desc(pinnedPosts.pinnedAt))
		.limit(MAX_PINNED_POSTS);

	return rows.map((r) => r.postId);
}
