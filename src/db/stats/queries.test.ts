// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { comments } from "@/db/comments/table";
import { mentions } from "@/db/mentions/table";
import { postReactions } from "@/db/post-reactions/table";
import { postImages, posts } from "@/db/posts/table";
import { pushDeliveryEvents } from "@/db/push-delivery-events/table";
import { seedRow, seedUser, setupTestDb } from "@/test/db";
import { getLeaderboard, getStatsSummary } from "./queries";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const NOW = new Date("2026-07-07T12:00:00.000Z");
const DAY = 86_400_000;
const MINUTE = 60_000;

function daysAgo(days: number) {
	return new Date(NOW.getTime() - days * DAY);
}

function seedAuthor(name: string) {
	return seedUser({ name });
}

function seedPost(authorId: string, createdAt: Date, deletedAt: Date | null = null) {
	return seedRow(posts, {
		id: crypto.randomUUID(),
		authorId,
		description: "Opis",
		videos: [],
		deletedAt,
		createdAt,
		updatedAt: createdAt,
	});
}

function seedPhoto(postId: string, createdAt: Date) {
	return seedRow(postImages, {
		id: crypto.randomUUID(),
		postId,
		cfImageId: crypto.randomUUID(),
		displayOrder: 0,
		createdAt,
	});
}

function seedComment(authorId: string, postId: string, createdAt: Date) {
	return seedRow(comments, {
		id: crypto.randomUUID(),
		postId,
		authorId,
		body: "Komentarz",
		createdAt,
		updatedAt: createdAt,
	});
}

/** Jedna reakcja na użytkownika na post (UNIQUE post_id + user_id) — reakcje jednego usera idą na osobne posty. */
async function seedReactions(userId: string, count: number) {
	for (let i = 0; i < count; i++) {
		const post = await seedPost(userId, daysAgo(1));
		await seedRow(postReactions, {
			id: crypto.randomUUID(),
			postId: post.id,
			userId,
			reactionType: "heart",
		});
	}
}

function seedMention(userId: string, postId: string, commentId: string | null = null) {
	return seedRow(mentions, { id: crypto.randomUUID(), userId, postId, commentId });
}

function seedDelivery(outcome: "success" | "gone" | "failure", createdAt: Date) {
	return seedRow(pushDeliveryEvents, {
		id: crypto.randomUUID(),
		endpoint: `https://web.push/${crypto.randomUUID()}`,
		userId: "u-1",
		outcome,
		statusCode: 201,
		triggerKind: "post",
		createdAt,
	});
}

/** Aktywność: Ania pisała dziś i tydzień temu, Tomek tylko tydzień temu, Ewa tylko komentowała dziś. */
async function seedActivity() {
	const ania = await seedAuthor("Ania");
	const tomek = await seedAuthor("Tomek");
	const ewa = await seedAuthor("Ewa");
	const stary = await seedAuthor("Stary");
	await seedPost(ania.id, new Date(NOW.getTime() - MINUTE));
	await seedPost(ania.id, daysAgo(3));
	await seedPost(ania.id, daysAgo(10));
	await seedPost(tomek.id, daysAgo(3));
	await seedPost(stary.id, daysAgo(8));
	await seedComment(ewa.id, (await seedPost(stary.id, daysAgo(20))).id, daysAgo(0));
	return { ania, tomek, ewa, stary };
}

describe("getStatsSummary", () => {
	it("counts distinct authors of posts and comments from the last 24 h and the last 7 days", async () => {
		await seedActivity();

		const summary = await getStatsSummary(NOW);

		expect(summary.dau).toBe(2);
		expect(summary.wau).toBe(3);
	});

	it("counts an author as active even when their content was deleted afterwards", async () => {
		const ania = await seedAuthor("Ania");
		const post = await seedPost(ania.id, daysAgo(0), new Date());
		await seedComment(ania.id, post.id, daysAgo(0));

		const summary = await getStatsSummary(NOW);

		expect(summary.dau).toBe(1);
	});

	it("returns zero activity for an empty instance", async () => {
		const summary = await getStatsSummary(NOW);

		expect(summary).toMatchObject({
			dau: 0,
			wau: 0,
			photosLast7Days: 0,
			pushDeliveryLast7Days: { attempts: 0, successes: 0, rate: 0 },
			totalPosts: 0,
			totalComments: 0,
			totalPhotos: 0,
			totalReactions: 0,
			totalMentions: 0,
		});
	});

	it("counts the photos uploaded in the 7-day window and the totals across everything ever stored", async () => {
		const ania = await seedAuthor("Ania");
		const old = await seedPost(ania.id, daysAgo(10));
		const recent = await seedPost(ania.id, daysAgo(2));
		const deleted = await seedPost(ania.id, daysAgo(2), new Date());
		await seedPhoto(recent.id, daysAgo(1));
		await seedPhoto(recent.id, daysAgo(6));
		await seedPhoto(old.id, daysAgo(9));
		await seedPhoto(deleted.id, daysAgo(2));
		await seedComment(ania.id, recent.id, daysAgo(2));
		await seedComment(ania.id, recent.id, daysAgo(2));
		await seedReactions(ania.id, 1);
		await seedMention(ania.id, recent.id);
		await seedMention(ania.id, recent.id);
		await seedMention(ania.id, recent.id);

		const summary = await getStatsSummary(NOW);

		expect(summary.photosLast7Days).toBe(3);
		expect(summary).toMatchObject({
			totalPosts: 4,
			totalComments: 2,
			totalPhotos: 4,
			totalReactions: 1,
			totalMentions: 3,
		});
	});

	it("computes the push delivery rate from the attempts inside the window only", async () => {
		await seedDelivery("success", daysAgo(1));
		await seedDelivery("success", daysAgo(2));
		await seedDelivery("success", daysAgo(6));
		await seedDelivery("failure", daysAgo(3));
		await seedDelivery("success", daysAgo(8));
		await seedDelivery("gone", new Date(NOW.getTime() + MINUTE));

		const summary = await getStatsSummary(NOW);

		expect(summary.pushDeliveryLast7Days).toEqual({ attempts: 4, successes: 3, rate: 0.75 });
	});

	it("rounds the delivery rate to 4 decimal places instead of leaving a long decimal", async () => {
		await seedDelivery("success", daysAgo(1));
		await seedDelivery("failure", daysAgo(1));
		await seedDelivery("gone", daysAgo(1));

		const summary = await getStatsSummary(NOW);

		expect(summary.pushDeliveryLast7Days).toEqual({ attempts: 3, successes: 1, rate: 0.3333 });
	});

	it("describes the 7-day window with ISO bounds", async () => {
		const summary = await getStatsSummary(NOW);

		expect(summary.windowEnd).toBe("2026-07-07T12:00:00.000Z");
		expect(summary.windowStart).toBe("2026-06-30T12:00:00.000Z");
	});
});

/** Ranking: Ania 3, Tomek 1 w każdej kategorii poza komentarzami i reakcjami (Tomek 2, Ania 1). */
async function seedLeaderboardData() {
	const ania = await seedAuthor("Ania");
	const tomek = await seedAuthor("Tomek");
	const aniaPost = await seedPost(ania.id, daysAgo(1));
	const tomekPost = await seedPost(tomek.id, daysAgo(1));
	await seedPhoto(aniaPost.id, daysAgo(1));
	await seedPhoto(aniaPost.id, daysAgo(1));
	await seedPhoto(tomekPost.id, daysAgo(1));
	await seedComment(tomek.id, aniaPost.id, daysAgo(1));
	await seedComment(tomek.id, aniaPost.id, daysAgo(1));
	const aniaComment = await seedComment(ania.id, tomekPost.id, daysAgo(1));
	await seedReaction(ania.id, tomekPost.id);
	// Jedna reakcja użytkownika na post (UNIQUE post_id + user_id) — dwie reakcje Tomka lecą na dwóch różnych postach Ani.
	await seedReaction(tomek.id, (await seedPost(ania.id, daysAgo(1))).id);
	await seedReaction(tomek.id, (await seedPost(ania.id, daysAgo(1))).id);
	await seedMention(ania.id, aniaPost.id);
	await seedMention(ania.id, aniaPost.id);
	await seedMention(ania.id, tomekPost.id, aniaComment.id);
	await seedMention(tomek.id, tomekPost.id);
	return { aniaPost };
}

function seedReaction(userId: string, postId: string) {
	return seedRow(postReactions, {
		id: crypto.randomUUID(),
		postId,
		userId,
		reactionType: "heart",
	});
}

async function seedRemovedMember(name = "Usunięty") {
	return seedUser({ name, deletedAt: new Date() });
}

describe("getLeaderboard", () => {
	it("ranks the authors of posts, leaving removed members out", async () => {
		await seedLeaderboardData();
		const removed = await seedRemovedMember();
		for (let i = 0; i < 5; i++) await seedPost(removed.id, daysAgo(1));

		expect(await getLeaderboard("posts", 10)).toEqual([
			{ name: "Ania", count: 3 },
			{ name: "Tomek", count: 1 },
		]);
	});

	it("ranks the authors of comments, leaving removed members out", async () => {
		const { aniaPost } = await seedLeaderboardData();
		const removed = await seedRemovedMember();
		for (let i = 0; i < 5; i++) await seedComment(removed.id, aniaPost.id, daysAgo(1));

		expect(await getLeaderboard("comments", 10)).toEqual([
			{ name: "Tomek", count: 2 },
			{ name: "Ania", count: 1 },
		]);
	});

	it("ranks the photos by the author of the post they belong to, leaving removed members out", async () => {
		await seedLeaderboardData();
		const removed = await seedRemovedMember();
		const removedPost = await seedPost(removed.id, daysAgo(1));
		for (let i = 0; i < 5; i++) await seedPhoto(removedPost.id, daysAgo(1));

		expect(await getLeaderboard("photos", 10)).toEqual([
			{ name: "Ania", count: 2 },
			{ name: "Tomek", count: 1 },
		]);
	});

	it("ranks who gave the reactions, leaving removed members out", async () => {
		await seedLeaderboardData();
		const removed = await seedRemovedMember();
		await seedReactions(removed.id, 7);

		expect(await getLeaderboard("reactions", 10)).toEqual([
			{ name: "Tomek", count: 2 },
			{ name: "Ania", count: 1 },
		]);
	});

	it("ranks who received the mentions, leaving removed members out", async () => {
		const { aniaPost } = await seedLeaderboardData();
		const removed = await seedRemovedMember();
		for (let i = 0; i < 4; i++) await seedMention(removed.id, aniaPost.id);

		expect(await getLeaderboard("mentions-received", 10)).toEqual([
			{ name: "Ania", count: 3 },
			{ name: "Tomek", count: 1 },
		]);
	});

	it("derives who made the mentions from the post or comment carrying them", async () => {
		await seedLeaderboardData();

		expect(await getLeaderboard("mentions-made", 10)).toEqual([
			{ name: "Ania", count: 3 },
			{ name: "Tomek", count: 1 },
		]);
	});

	it("keeps only the top entries and breaks ties by name", async () => {
		const zosia = await seedAuthor("Zosia");
		const adam = await seedAuthor("Adam");
		const marysia = await seedAuthor("Marysia");
		const ewa = await seedAuthor("Ewa");
		await seedPost(zosia.id, daysAgo(1));
		await seedPost(adam.id, daysAgo(1));
		await seedPost(marysia.id, daysAgo(1));
		await seedPost(ewa.id, daysAgo(1));
		await seedPost(ewa.id, daysAgo(1));

		expect(await getLeaderboard("posts", 3)).toEqual([
			{ name: "Ewa", count: 2 },
			{ name: "Adam", count: 1 },
			{ name: "Marysia", count: 1 },
		]);
	});

	it("returns nothing on an empty instance", async () => {
		expect(await getLeaderboard("posts", 3)).toEqual([]);
	});
});
