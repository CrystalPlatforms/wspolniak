// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { eq } from "drizzle-orm";
import { seedPost, seedRow, seedUser, setupTestDb, testDb } from "@/test/db";
import {
	createBookmark,
	deleteBookmark,
	deleteBookmarksByPost,
	listBookmarksForUser,
} from "./queries";
import { bookmarks } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const DAY = 86_400_000;
const BASE = new Date("2026-07-14T12:00:00Z");

function at(daysAgo: number): Date {
	return new Date(BASE.getTime() - daysAgo * DAY);
}

function storedBookmarks() {
	return testDb().select().from(bookmarks).orderBy(bookmarks.createdAt);
}

describe("createBookmark", () => {
	it("stores the bookmark for the user and post and returns the stored row", async () => {
		const user = await seedUser();
		const { post } = await seedPost();

		const bookmark = await createBookmark({ userId: user.id, postId: post.id });

		expect(bookmark).toMatchObject({ userId: user.id, postId: post.id });
		expect(await storedBookmarks()).toEqual([bookmark]);
	});

	it("returns null and keeps the single row when the user already bookmarked the post", async () => {
		const user = await seedUser();
		const { post } = await seedPost();
		const first = await createBookmark({ userId: user.id, postId: post.id });

		const second = await createBookmark({ userId: user.id, postId: post.id });

		expect(second).toBeNull();
		expect(await storedBookmarks()).toEqual([first]);
	});

	it("lets another user bookmark the same post", async () => {
		const { post } = await seedPost();
		const ania = await seedUser({ name: "Ania" });
		const tomek = await seedUser({ name: "Tomek" });

		await createBookmark({ userId: ania.id, postId: post.id });
		const bookmark = await createBookmark({ userId: tomek.id, postId: post.id });

		expect(bookmark).toMatchObject({ userId: tomek.id, postId: post.id });
		expect(await storedBookmarks()).toHaveLength(2);
	});
});

describe("listBookmarksForUser", () => {
	it("returns only the user's bookmarks, newest first", async () => {
		const user = await seedUser();
		const other = await seedUser({ name: "Inna" });
		const oldest = await seedPost({ description: "najstarszy" });
		const newest = await seedPost({ description: "najnowszy" });
		const middle = await seedPost({ description: "środkowy" });
		const foreign = await seedPost({ description: "cudzy" });
		await seedRow(bookmarks, {
			id: "b-old",
			userId: user.id,
			postId: oldest.post.id,
			createdAt: at(3),
		});
		await seedRow(bookmarks, {
			id: "b-new",
			userId: user.id,
			postId: newest.post.id,
			createdAt: at(0),
		});
		await seedRow(bookmarks, {
			id: "b-mid",
			userId: user.id,
			postId: middle.post.id,
			createdAt: at(1),
		});
		await seedRow(bookmarks, {
			id: "b-foreign",
			userId: other.id,
			postId: foreign.post.id,
			createdAt: at(0),
		});

		const result = await listBookmarksForUser(user.id);

		expect(result.map((bookmark) => bookmark.id)).toEqual(["b-new", "b-mid", "b-old"]);
	});

	it("returns an empty array when the user has no bookmarks", async () => {
		const user = await seedUser();
		const other = await seedUser({ name: "Inna" });
		const { post } = await seedPost();
		await createBookmark({ userId: other.id, postId: post.id });

		expect(await listBookmarksForUser(user.id)).toEqual([]);
	});
});

describe("deleteBookmark", () => {
	it("removes the user's bookmark and returns it", async () => {
		const user = await seedUser();
		const { post } = await seedPost();
		const bookmark = await createBookmark({ userId: user.id, postId: post.id });

		const deleted = await deleteBookmark(user.id, post.id);

		expect(deleted).toEqual(bookmark);
		expect(await storedBookmarks()).toEqual([]);
	});

	it("does not remove another user's bookmark of the same post", async () => {
		const user = await seedUser();
		const other = await seedUser({ name: "Inna" });
		const { post } = await seedPost();
		const foreign = await createBookmark({ userId: other.id, postId: post.id });

		expect(await deleteBookmark(user.id, post.id)).toBeNull();
		expect(await storedBookmarks()).toEqual([foreign]);
	});

	it("returns null when there is nothing to delete", async () => {
		expect(await deleteBookmark("u-nobody", "p-none")).toBeNull();
	});
});

describe("deleteBookmarksByPost", () => {
	it("removes every user's bookmark of the post and leaves other posts alone", async () => {
		const ania = await seedUser({ name: "Ania" });
		const tomek = await seedUser({ name: "Tomek" });
		const { post } = await seedPost();
		const { post: other } = await seedPost({ description: "inny" });
		await createBookmark({ userId: ania.id, postId: post.id });
		await createBookmark({ userId: tomek.id, postId: post.id });
		const kept = await createBookmark({ userId: ania.id, postId: other.id });

		await deleteBookmarksByPost(post.id);

		const remaining = await testDb().select().from(bookmarks).where(eq(bookmarks.postId, post.id));
		expect(remaining).toEqual([]);
		expect(await listBookmarksForUser(ania.id)).toEqual([kept]);
	});

	it("resolves when the post has no bookmarks", async () => {
		await expect(deleteBookmarksByPost("p-none")).resolves.toBeUndefined();
	});
});
