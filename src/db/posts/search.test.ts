// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { seedPost, seedUser, setupTestDb, testDb } from "@/test/db";
import { reorderPostImages } from "./queries";
import { searchPosts } from "./search";
import { posts } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const DAY = 86_400_000;
const BASE = new Date("2026-09-01T12:00:00Z");

function daysAgo(days: number): Date {
	return new Date(BASE.getTime() - days * DAY);
}

function ids(result: { id: string }[]) {
	return result.map((post) => post.id);
}

async function seedAuthorWithPost(name: string, input: Parameters<typeof seedPost>[0]) {
	const author = await seedUser({ name });
	return seedPost({ ...input, authorId: author.id });
}

describe("searchPosts — keyword search", () => {
	it("ranks posts by the number of tokens hit, case-insensitively, and leaves unrelated posts out", async () => {
		const both = await seedPost({ description: "Wakacje nad morzem", createdAt: daysAgo(1) });
		const one = await seedPost({ description: "WAKACJE w górach", createdAt: BASE });
		await seedPost({ description: "Kolacja u babci" });

		const result = await searchPosts("Wakacje morzem", 8);

		expect(ids(result)).toEqual([both.post.id, one.post.id]);
	});

	it("resolves ties by the newer post", async () => {
		const older = await seedPost({ description: "Wakacje nad morzem", createdAt: daysAgo(2) });
		const newer = await seedPost({ description: "Morze i wakacje", createdAt: daysAgo(1) });

		const result = await searchPosts("wakacje morze", 8);

		expect(ids(result)).toEqual([newer.post.id, older.post.id]);
	});

	it("finds posts by the author's name even when they have no description", async () => {
		const mama = await seedAuthorWithPost("Mama", { description: null, createdAt: BASE });
		await seedAuthorWithPost("Tata", { description: "Bez opisu też", createdAt: BASE });

		const result = await searchPosts("mama", 8);

		expect(ids(result)).toEqual([mama.post.id]);
		expect(result[0]).toMatchObject({ description: "", authorName: "Mama", cfImageId: null });
	});

	it("finds posts by a fragment of the poll question or of the location label", async () => {
		const polled = await seedPost({
			description: "Wieczór rodzinny",
			poll: { question: "Kto jedzie z nami nad morze?", options: ["Ja", "Nie ja"] },
		});
		const located = await seedPost({
			description: "Wspólny wyjazd",
			location: { lat: 54.4, lng: 18.6, label: "Plaża Stogi" },
		});

		expect(ids(await searchPosts("morze", 8))).toEqual([polled.post.id]);
		expect(ids(await searchPosts("stogi", 8))).toEqual([located.post.id]);
	});

	it("ranks hits in the poll question and the location label like description hits", async () => {
		const older = await seedPost({
			description: "Spotkanie",
			createdAt: daysAgo(2),
			poll: { question: "Dokąd pojedziemy? Nad morze?", options: ["Morze", "Góry"] },
		});
		const newer = await seedPost({
			description: "Spotkanie",
			createdAt: daysAgo(1),
			location: { lat: 1, lng: 2, label: "Morze" },
		});
		const onlyOne = await seedPost({ description: "Spotkanie", createdAt: BASE });

		const result = await searchPosts("morze spotkanie", 8);

		expect(ids(result)).toEqual([newer.post.id, older.post.id, onlyOne.post.id]);
	});

	it("does not index poll options", async () => {
		await seedPost({
			description: "Obiad",
			poll: { question: "Co jemy?", options: ["Pizza", "Rosół"] },
		});

		expect(await searchPosts("pizza", 8)).toEqual([]);
	});

	it("skips soft-deleted posts", async () => {
		await seedPost({ description: "Wakacje nad morzem", deletedAt: new Date() });

		expect(await searchPosts("wakacje", 8)).toEqual([]);
	});

	it("returns the first image by display order, or null for a post without images", async () => {
		const withImages = await seedPost({
			description: "Wakacje",
			cfImageIds: ["cf-second", "cf-first"],
			createdAt: BASE,
		});
		const reordered = await reorderPostImages(
			withImages.post.id,
			withImages.images.map((image) => image.id).reverse(),
		);
		await seedPost({ description: "Wakacje", createdAt: daysAgo(1) });

		const result = await searchPosts("wakacje", 8);

		expect(result[0]).toMatchObject({ id: reordered[0]?.postId, cfImageId: "cf-first" });
		expect(result[1]?.cfImageId).toBeNull();
	});

	it("returns only the public PostMatch fields", async () => {
		await seedPost({
			description: "Opis",
			poll: { question: "Pytanie?", options: ["a", "b"] },
			location: { lat: 0, lng: 0, label: "Etykieta" },
		});

		const [match] = await searchPosts("pytanie", 8);

		expect(Object.keys(match ?? {}).sort()).toEqual([
			"authorName",
			"cfImageId",
			"createdAt",
			"description",
			"id",
		]);
	});

	it("returns an empty result when the query has no usable token", async () => {
		await seedPost({ description: "Wakacje" });

		expect(await searchPosts("ab !!!", 8)).toEqual([]);
	});

	it("returns an empty result for a non-positive limit and respects a positive one", async () => {
		await seedPost({ description: "Wakacje nad morzem", createdAt: BASE });
		await seedPost({ description: "Wakacje w górach", createdAt: daysAgo(1) });

		expect(await searchPosts("wakacje", 0)).toEqual([]);
		expect(ids(await searchPosts("wakacje", 1))).toHaveLength(1);
	});
});

describe("searchPosts — date intent", () => {
	it("'najstarszy' returns the oldest posts first, ignoring the other words", async () => {
		const oldest = await seedPost({ description: "Najnowszy", createdAt: daysAgo(2) });
		const middle = await seedPost({ description: "Najstarszy", createdAt: daysAgo(1) });
		const newest = await seedPost({ description: "Środkowy", createdAt: BASE });

		const result = await searchPosts("pokaż najstarszy post", 3);

		expect(ids(result)).toEqual([oldest.post.id, middle.post.id, newest.post.id]);
	});

	it("'najnowszy' returns the newest posts first within the limit", async () => {
		const oldest = await seedPost({ description: "Stary", createdAt: daysAgo(2) });
		const newest = await seedPost({ description: "Nowy", createdAt: BASE });
		const middle = await seedPost({ description: "Środkowy", createdAt: daysAgo(1) });

		const result = await searchPosts("najnowszy post", 2);

		expect(ids(result)).toEqual([newest.post.id, middle.post.id]);
		expect(result.some((post) => post.id === oldest.post.id)).toBe(false);
	});

	it("skips soft-deleted posts", async () => {
		await seedPost({ description: "Stary", createdAt: daysAgo(1), deletedAt: new Date() });
		const live = await seedPost({ description: "Żywy", createdAt: BASE });

		expect(ids(await searchPosts("najstarszy post", 3))).toEqual([live.post.id]);
	});

	it("'najstarszy' reaches the oldest post even when the archive exceeds the 1000-post pool", async () => {
		const oldest = await seedPost({
			id: "post-oldest",
			description: "Pierwszy",
			createdAt: daysAgo(2000),
		});
		const authorId = oldest.authorId;
		const bulk = Array.from({ length: 1000 }, (_, i) => ({
			id: `post-bulk-${String(i).padStart(4, "0")}`,
			authorId,
			description: `Archiwum ${i}`,
			createdAt: daysAgo(1000 - i),
		}));
		await testDb().insert(posts).values(bulk);

		const result = await searchPosts("najstarszy post", 3);

		expect(result[0]?.id).toBe("post-oldest");
	});
});
