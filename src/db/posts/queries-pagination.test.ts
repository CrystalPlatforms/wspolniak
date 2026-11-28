// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { seedPost, setupTestDb } from "@/test/db";
import { listPaginatedPosts, softDeletePost } from "./queries";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const BASE = new Date("2026-07-14T12:00:00Z");
const MINUTE = 60_000;

function at(minutesAgo: number): Date {
	return new Date(BASE.getTime() - minutesAgo * MINUTE);
}

/** Post o znanym id i dacie; obrazki ustawiają `displayOrder` 0..n-1. */
function seedDatedPost(id: string, minutesAgo: number, imageCount = 1) {
	const cfImageIds = Array.from({ length: imageCount }, (_, i) => `cf-${id}-${i}`);
	return seedPost({ id, createdAt: at(minutesAgo), cfImageIds, description: `Post ${id}` });
}

function ids(list: { id: string }[]) {
	return list.map((post) => post.id);
}

describe("listPaginatedPosts", () => {
	it("returns the newest posts first and a cursor pointing at the oldest returned post", async () => {
		await seedDatedPost("post-1", 2);
		await seedDatedPost("post-2", 1);
		await seedDatedPost("post-3", 0, 2);

		const page = await listPaginatedPosts({ limit: 2 });

		expect(ids(page.posts)).toEqual(["post-3", "post-2"]);
		expect(page.posts[0]?.images.map((image) => image.cfImageId)).toEqual([
			"cf-post-3-0",
			"cf-post-3-1",
		]);
		expect(page.nextCursor).toEqual({ createdAt: at(1).toISOString(), id: "post-2" });
	});

	it("walks every post exactly once across pages, newest first", async () => {
		for (let i = 1; i <= 5; i++) await seedDatedPost(`post-${i}`, i);

		const seen: string[] = [];
		let cursor: { createdAt: string; id: string } | undefined;
		let pages = 0;
		while (pages < 10) {
			const page = await listPaginatedPosts({ limit: 2, cursor });
			seen.push(...ids(page.posts));
			pages++;
			if (!page.nextCursor) break;
			cursor = page.nextCursor;
		}

		expect(pages).toBe(3);
		expect(seen).toEqual(["post-1", "post-2", "post-3", "post-4", "post-5"]);
	});

	it("orders posts with equal timestamps by id, newest first, and pages through them without repeats", async () => {
		for (const id of ["p-a", "p-b", "p-c", "p-d"]) {
			await seedPost({ id, createdAt: BASE, description: id });
		}

		const first = await listPaginatedPosts({ limit: 2 });
		const second = await listPaginatedPosts({ limit: 2, cursor: first.nextCursor ?? undefined });

		expect(first.nextCursor).toEqual({ createdAt: BASE.toISOString(), id: "p-c" });
		expect(ids(first.posts)).toEqual(["p-d", "p-c"]);
		expect(second).toEqual({
			posts: [expect.objectContaining({ id: "p-b" }), expect.objectContaining({ id: "p-a" })],
			nextCursor: null,
		});
	});

	it("skips soft-deleted posts", async () => {
		await seedDatedPost("post-live", 0);
		await seedPost({ id: "post-deleted", createdAt: at(1), deletedAt: at(0) });

		const page = await listPaginatedPosts({ limit: 10 });

		expect(ids(page.posts)).toEqual(["post-live"]);
		expect(page.nextCursor).toBeNull();
	});

	it("excludes the given ids", async () => {
		for (let i = 1; i <= 4; i++) await seedDatedPost(`post-${i}`, i);

		const page = await listPaginatedPosts({ limit: 10, excludeIds: ["post-1", "post-3"] });

		expect(ids(page.posts)).toEqual(["post-2", "post-4"]);
	});

	it("returns a null cursor when the page is not full and at the exact boundary", async () => {
		await seedDatedPost("post-1", 1);
		await seedDatedPost("post-2", 0);

		expect((await listPaginatedPosts({ limit: 3 })).nextCursor).toBeNull();
		expect((await listPaginatedPosts({ limit: 2 })).nextCursor).toBeNull();
		const overflow = await listPaginatedPosts({ limit: 1 });
		expect(ids(overflow.posts)).toEqual(["post-2"]);
		expect(overflow.nextCursor).toEqual({ createdAt: at(0).toISOString(), id: "post-2" });
	});

	it("limits posts, not image rows", async () => {
		await seedDatedPost("post-single", 1, 1);
		const triple = await seedDatedPost("post-triple", 0, 3);

		const page = await listPaginatedPosts({ limit: 2 });

		expect(ids(page.posts)).toEqual(["post-triple", "post-single"]);
		expect(page.posts[0]?.images).toEqual(triple.images);
		expect(page.nextCursor).toBeNull();
	});

	it("accepts a cursor whose post has since been deleted", async () => {
		const middle = await seedDatedPost("post-2", 1);
		await seedDatedPost("post-3", 0);
		await seedDatedPost("post-1", 2);
		await softDeletePost(middle.post.id);

		const page = await listPaginatedPosts({
			limit: 10,
			cursor: { createdAt: middle.post.createdAt.toISOString(), id: middle.post.id },
		});

		expect(ids(page.posts)).toEqual(["post-1"]);
	});

	it("returns an empty page and a null cursor when nothing is left", async () => {
		const only = await seedDatedPost("post-only", 0);

		const page = await listPaginatedPosts({
			limit: 5,
			cursor: { createdAt: only.post.createdAt.toISOString(), id: only.post.id },
		});

		expect(page).toEqual({ posts: [], nextCursor: null });
	});
});
