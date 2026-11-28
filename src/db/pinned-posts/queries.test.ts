// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { seedPost, seedRow, setupTestDb, testDb } from "@/test/db";
import { listPinnedPostIds, pinPost, unpinPost } from "./queries";
import { pinnedPosts } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const MINUTE = 60_000;
const BASE = new Date("2026-07-14T12:00:00Z");

function at(minutesAgo: number): Date {
	return new Date(BASE.getTime() - minutesAgo * MINUTE);
}

async function storedPinCount(): Promise<number> {
	return (await testDb().select().from(pinnedPosts)).length;
}

describe("pinPost", () => {
	it("stores the pin with the current time and puts the post first in the pinned list", async () => {
		const { post } = await seedPost();
		const { post: older } = await seedPost();
		await seedRow(pinnedPosts, { id: "pin-old", postId: older.id, pinnedAt: at(30) });

		const pin = await pinPost(post.id);

		expect(pin).toMatchObject({ postId: post.id });
		expect(pin.pinnedAt.getTime()).toBeGreaterThanOrEqual(at(1).getTime());
		expect(await listPinnedPostIds()).toEqual([post.id, older.id]);
		expect(await storedPinCount()).toBe(2);
	});

	it("refuses the fourth pin with AppError 422 and stores nothing", async () => {
		const posts = await Promise.all([seedPost(), seedPost(), seedPost()]);
		for (const { post } of posts) await pinPost(post.id);

		const fourth = await seedPost();

		await expect(pinPost(fourth.post.id)).rejects.toMatchObject({
			name: "AppError",
			status: 422,
			message: "Osiągnięto limit przypiętych postów (3)",
		});
		expect(await storedPinCount()).toBe(3);
	});

	it("allows a new pin once another one is unpinned", async () => {
		const first = await seedPost();
		const second = await seedPost();
		const third = await seedPost();
		for (const { post } of [first, second, third]) await pinPost(post.id);
		await unpinPost(first.post.id);

		const { post: fourth } = await seedPost();

		await expect(pinPost(fourth.id)).resolves.toBeDefined();
		expect(await listPinnedPostIds()).toHaveLength(3);
	});

	it("pinning an already pinned post again keeps a single pin instead of rejecting", async () => {
		const { post } = await seedPost();
		await pinPost(post.id);

		await expect(pinPost(post.id)).resolves.toBeDefined();

		expect(await storedPinCount()).toBe(1);
	});
});

describe("unpinPost", () => {
	it("removes the pin and returns the removed row", async () => {
		const { post } = await seedPost();
		const pin = await pinPost(post.id);

		expect(await unpinPost(post.id)).toEqual(pin);
		expect(await listPinnedPostIds()).toEqual([]);
	});

	it("returns null when the post is not pinned", async () => {
		expect(await unpinPost("p-none")).toBeNull();
	});
});

describe("listPinnedPostIds", () => {
	it("returns at most MAX_PINNED_POSTS posts even when more rows exist", async () => {
		const posts = await Promise.all(
			[1, 2, 3, 4, 5].map((i) => seedPost({ description: `Post ${i}` })),
		);
		for (const [index, { post }] of posts.entries()) {
			await seedRow(pinnedPosts, { id: `pin-${index}`, postId: post.id, pinnedAt: at(index) });
		}

		expect(await listPinnedPostIds()).toEqual(posts.slice(0, 3).map(({ post }) => post.id));
	});

	it("returns an empty array when nothing is pinned", async () => {
		expect(await storedPinCount()).toBe(0);
		expect(await listPinnedPostIds()).toEqual([]);
	});
});
