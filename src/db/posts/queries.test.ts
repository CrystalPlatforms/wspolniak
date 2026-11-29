// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { eq } from "drizzle-orm";
import { seedPost, seedUser, setupTestDb, testDb } from "@/test/db";
import {
	addPostImages,
	countUserPostsToday,
	createPost,
	deletePostImage,
	getPostById,
	listPaginatedPosts,
	listPostsByIds,
	reorderPostImages,
	softDeletePost,
	updatePost,
} from "./queries";
import { posts } from "./table";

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

function imageIds(post: { images: { cfImageId: string }[] }) {
	return post.images.map((image) => image.cfImageId);
}

function imageIdByCf(images: { id: string; cfImageId: string }[], cfImageId: string) {
	return images.find((image) => image.cfImageId === cfImageId)?.id ?? `missing-${cfImageId}`;
}

async function storedDeletedAt(postId: string) {
	const rows = await testDb()
		.select({ deletedAt: posts.deletedAt })
		.from(posts)
		.where(eq(posts.id, postId));
	return rows[0]?.deletedAt;
}

describe("createPost", () => {
	it("stores the post with its author and images in display order, and returns both", async () => {
		const author = await seedUser({ name: "Tomek" });

		const { post, images } = await createPost({
			authorId: author.id,
			description: "Wakacje",
			cfImageIds: ["cf-b", "cf-a"],
		});

		expect(post).toMatchObject({
			authorId: author.id,
			description: "Wakacje",
			videos: [],
			poll: null,
			location: null,
			deletedAt: null,
		});
		expect(images.map((image) => [image.postId, image.cfImageId, image.displayOrder])).toEqual([
			[post.id, "cf-b", 0],
			[post.id, "cf-a", 1],
		]);
		expect(await getPostById(post.id)).toMatchObject({
			id: post.id,
			author: { id: author.id, name: "Tomek" },
			images,
		});
	});

	it("creates a post without images", async () => {
		const author = await seedUser();

		const { post, images } = await createPost({ authorId: author.id, description: null });

		expect(images).toEqual([]);
		expect((await getPostById(post.id))?.images).toEqual([]);
	});

	it("round-trips videos, poll and location through the JSONB columns", async () => {
		const author = await seedUser();
		const videos = [
			{
				youtubeVideoId: "dQw4w9WgXcQ",
				title: "Wakacje",
				thumbnailUrl: "https://img.example/1.jpg",
			},
			{ youtubeVideoId: "abc12345_-E", title: "Morze", thumbnailUrl: "https://img.example/2.jpg" },
		];
		const poll = { question: "Morze czy góry?", options: ["Morze", "Góry", "Jezioro"] };
		const location = { lat: 54.44, lng: 18.56, label: "Sopot" };

		const { post } = await createPost({
			authorId: author.id,
			description: "Wyjazd",
			videos,
			poll,
			location,
		});

		expect(post).toMatchObject({ videos, poll, location });
		expect(await getPostById(post.id)).toMatchObject({ videos, poll, location });
	});
});

describe("getPostById", () => {
	it("returns the post with its author and images in display order", async () => {
		const author = await seedUser({ name: "Tomek" });
		const { post, images } = await seedPost({
			authorId: author.id,
			cfImageIds: ["cf-1", "cf-2", "cf-3"],
		});

		const fetched = await getPostById(post.id);

		expect(fetched).toMatchObject({ id: post.id, author: { id: author.id, name: "Tomek" } });
		expect(fetched?.images).toEqual(images);
	});

	it("returns null for an unknown id and for a soft-deleted post", async () => {
		const { post } = await seedPost({ deletedAt: at(0) });

		expect(await getPostById(post.id)).toBeNull();
		expect(await getPostById("p-none")).toBeNull();
	});

	it("gives the post an empty author when the user row is missing", async () => {
		const { post } = await seedPost({ authorId: "u-ghost" });

		expect((await getPostById(post.id))?.author).toEqual({ id: "", name: "" });
	});
});

describe("updatePost", () => {
	it("stores the new description, bumps updatedAt and keeps createdAt", async () => {
		const { post } = await seedPost({ description: "Stary", createdAt: at(30) });
		const before = Date.now();

		const updated = await updatePost(post.id, { description: "Nowy" });

		expect(updated).toMatchObject({ id: post.id, description: "Nowy", createdAt: at(30) });
		expect(updated?.updatedAt.getTime() ?? 0).toBeGreaterThanOrEqual(before);
		expect((await getPostById(post.id))?.description).toBe("Nowy");
	});

	it("replaces the videos only when the field is given", async () => {
		const videos = [
			{
				youtubeVideoId: "dQw4w9WgXcQ",
				title: "Wakacje",
				thumbnailUrl: "https://img.example/1.jpg",
			},
		];
		const replacement = [
			{ youtubeVideoId: "abc12345_-E", title: "Morze", thumbnailUrl: "https://img.example/2.jpg" },
		];
		const { post } = await seedPost({ videos });

		await updatePost(post.id, { description: "Tylko opis" });
		expect((await getPostById(post.id))?.videos).toEqual(videos);

		await updatePost(post.id, { videos: replacement });
		expect((await getPostById(post.id))?.videos).toEqual(replacement);

		await updatePost(post.id, { videos: [] });
		expect((await getPostById(post.id))?.videos).toEqual([]);
	});

	it("sets, changes and removes the location, and leaves it alone when not given", async () => {
		const { post } = await seedPost();
		const first = { lat: 54.44, lng: 18.56, label: "Sopot" };
		const second = { lat: 50.06, lng: 19.94, label: "Kraków" };

		await updatePost(post.id, { location: first });
		expect((await getPostById(post.id))?.location).toEqual(first);

		await updatePost(post.id, { location: second });
		expect((await getPostById(post.id))?.location).toEqual(second);

		await updatePost(post.id, { description: "Bez zmiany lokalizacji" });
		expect((await getPostById(post.id))?.location).toEqual(second);

		await updatePost(post.id, { location: null });
		expect((await getPostById(post.id))?.location).toBeNull();
	});

	it("never touches the poll", async () => {
		const poll = { question: "Morze czy góry?", options: ["Morze", "Góry"] };
		const { post } = await seedPost({ poll });

		await updatePost(post.id, { description: "Nowy", videos: [], location: null });

		expect((await getPostById(post.id))?.poll).toEqual(poll);
	});

	it("returns null for an unknown or a soft-deleted post", async () => {
		const { post } = await seedPost({ deletedAt: at(0) });

		expect(await updatePost(post.id, { description: "Nowy" })).toBeNull();
		expect(await updatePost("p-none", { description: "Nowy" })).toBeNull();
	});
});

describe("addPostImages", () => {
	it("appends the images after the existing ones with the given start order", async () => {
		const { post } = await seedPost({ cfImageIds: ["cf-1", "cf-2"] });

		const added = await addPostImages(post.id, ["cf-3", "cf-4"], 2);

		expect(added.map((image) => [image.cfImageId, image.displayOrder])).toEqual([
			["cf-3", 2],
			["cf-4", 3],
		]);
		const fetched = await getPostById(post.id);
		expect(fetched ? imageIds(fetched) : []).toEqual(["cf-1", "cf-2", "cf-3", "cf-4"]);
	});

	it("returns an empty array for no image ids", async () => {
		expect(await addPostImages("p-1", [], 0)).toEqual([]);
	});
});

describe("deletePostImage", () => {
	it("removes only an image that belongs to the post", async () => {
		const { post, images } = await seedPost({ cfImageIds: ["cf-1", "cf-2"] });
		const other = await seedPost({ cfImageIds: ["cf-9"] });

		expect(await deletePostImage(post.id, imageIdByCf(images, "cf-1"))).toMatchObject({
			cfImageId: "cf-1",
		});
		expect(await deletePostImage(post.id, imageIdByCf(other.images, "cf-9"))).toBeNull();
		expect(await deletePostImage("p-other", imageIdByCf(images, "cf-2"))).toBeNull();

		const fetched = await getPostById(post.id);
		expect(fetched ? imageIds(fetched) : []).toEqual(["cf-2"]);
		expect(await getPostById(other.post.id)).toMatchObject({ images: [{ cfImageId: "cf-9" }] });
	});
});

describe("reorderPostImages", () => {
	it("persists the given order and ignores ids that are unknown or belong to another post", async () => {
		const { post, images } = await seedPost({ cfImageIds: ["cf-1", "cf-2", "cf-3"] });
		const other = await seedPost({ cfImageIds: ["cf-9"] });

		const reordered = await reorderPostImages(post.id, [
			imageIdByCf(images, "cf-3"),
			imageIdByCf(other.images, "cf-9"),
			imageIdByCf(images, "cf-1"),
			imageIdByCf(images, "cf-2"),
		]);

		expect(reordered.map((image) => image.cfImageId)).toEqual(["cf-3", "cf-1", "cf-2"]);
		const fetched = await getPostById(post.id);
		expect(fetched ? imageIds(fetched) : []).toEqual(["cf-3", "cf-1", "cf-2"]);
		expect(await getPostById(other.post.id)).toMatchObject({
			images: [{ cfImageId: "cf-9", displayOrder: 0 }],
		});
	});

	it("returns an empty array for no image ids", async () => {
		expect(await reorderPostImages("p-1", [])).toEqual([]);
	});
});

describe("softDeletePost", () => {
	it("stamps deletedAt and hides the post from every read while the row stays", async () => {
		const { post } = await seedPost({ createdAt: at(0) });
		await seedPost({ createdAt: at(1) });
		const before = Date.now();

		const deleted = await softDeletePost(post.id);

		expect(deleted?.deletedAt?.getTime() ?? 0).toBeGreaterThanOrEqual(before);
		expect(await storedDeletedAt(post.id)).toEqual(deleted?.deletedAt);
		expect(await getPostById(post.id)).toBeNull();
		expect((await listPaginatedPosts({ limit: 10 })).posts.map((p) => p.id)).not.toContain(post.id);
		expect(await listPostsByIds([post.id])).toEqual([]);
	});

	it("returns null when the post is already deleted or unknown", async () => {
		const { post } = await seedPost({ deletedAt: at(0) });

		expect(await softDeletePost(post.id)).toBeNull();
		expect(await softDeletePost("p-none")).toBeNull();
	});
});

describe("countUserPostsToday", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it("counts the author's posts since UTC midnight, regardless of the runtime timezone", async () => {
		// 2026-07-14 12:00 UTC; północ UTC tego dnia i post tuż przed nią.
		vi.setSystemTime(new Date("2026-07-14T12:00:00Z"));
		const utcMidnight = new Date("2026-07-14T00:00:00Z");
		const author = await seedUser();
		const other = await seedUser({ name: "Inna" });
		await seedPost({ authorId: author.id, createdAt: utcMidnight });
		await seedPost({ authorId: author.id, createdAt: new Date(utcMidnight.getTime() - 1) });
		await seedPost({ authorId: author.id, createdAt: new Date("2026-07-13T23:30:00Z") });
		await seedPost({ authorId: other.id, createdAt: utcMidnight });

		expect(await countUserPostsToday(author.id)).toBe(1);
		expect(await countUserPostsToday(other.id)).toBe(1);
		expect(await countUserPostsToday("u-nobody")).toBe(0);
	});
});

describe("listPostsByIds", () => {
	it("returns the posts in the requested order with their images, skipping deleted and unknown ids", async () => {
		const newest = await seedPost({ createdAt: at(1), cfImageIds: ["cf-new"] });
		const oldest = await seedPost({ createdAt: at(2), cfImageIds: ["cf-old"] });
		const deleted = await seedPost({ createdAt: at(0), deletedAt: at(0) });

		const result = await listPostsByIds([
			oldest.post.id,
			"p-unknown",
			deleted.post.id,
			newest.post.id,
		]);

		expect(result.map((post) => post.id)).toEqual([oldest.post.id, newest.post.id]);
		expect(result.map((post) => imageIds(post))).toEqual([["cf-old"], ["cf-new"]]);
	});

	it("returns an empty array for an empty list", async () => {
		expect(await listPostsByIds([])).toEqual([]);
	});
});
