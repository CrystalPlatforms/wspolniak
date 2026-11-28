// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { eq } from "drizzle-orm";
import { seedPost, seedRow, seedUser, setupTestDb, testDb } from "@/test/db";
import { getPostPollResults, voteOnPostPoll } from "./polls";
import { postPollVotes } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const POLL = { question: "Dokąd na wakacje?", options: ["Morze", "Góry", "Jezioro"] };

async function votesOf(postId: string) {
	return testDb()
		.select()
		.from(postPollVotes)
		.where(eq(postPollVotes.postId, postId))
		.orderBy(postPollVotes.userId);
}

describe("voteOnPostPoll", () => {
	it("records the vote and returns the counts with the caller's choice", async () => {
		const { post } = await seedPost({ poll: POLL });
		const ania = await seedUser({ name: "Ania" });

		const result = await voteOnPostPoll(post.id, ania.id, 1);

		expect(result).toEqual({ counts: [0, 1, 0], myVoteIndex: 1 });
		const votes = await votesOf(post.id);
		expect(votes).toHaveLength(1);
		expect(votes[0]).toMatchObject({ postId: post.id, userId: ania.id, optionIndex: 1 });
	});

	it("changes an existing vote in place: one row per user, the counts move", async () => {
		const { post } = await seedPost({ poll: POLL });
		const ania = await seedUser({ name: "Ania" });
		await voteOnPostPoll(post.id, ania.id, 0);

		const changed = await voteOnPostPoll(post.id, ania.id, 2);

		expect(changed).toEqual({ counts: [0, 0, 1], myVoteIndex: 2 });
		expect(await votesOf(post.id)).toHaveLength(1);
	});

	it("keeps the vote when the same option is chosen again (no un-vote)", async () => {
		const { post } = await seedPost({ poll: POLL });
		const ania = await seedUser({ name: "Ania" });
		await voteOnPostPoll(post.id, ania.id, 1);
		const before = await votesOf(post.id);

		const again = await voteOnPostPoll(post.id, ania.id, 1);

		expect(again).toEqual({ counts: [0, 1, 0], myVoteIndex: 1 });
		expect(await votesOf(post.id)).toEqual(before);
	});

	it("aggregates the votes of several users per option and keeps posts apart", async () => {
		const { post } = await seedPost({ poll: POLL });
		const { post: other } = await seedPost({ poll: POLL });
		const ania = await seedUser({ name: "Ania" });
		const tomek = await seedUser({ name: "Tomek" });
		const kasia = await seedUser({ name: "Kasia" });
		await voteOnPostPoll(post.id, ania.id, 0);
		await voteOnPostPoll(post.id, tomek.id, 0);
		await voteOnPostPoll(post.id, kasia.id, 2);
		await voteOnPostPoll(other.id, ania.id, 1);

		expect((await voteOnPostPoll(post.id, ania.id, 0)).counts).toEqual([2, 0, 1]);
		expect(await votesOf(other.id)).toHaveLength(1);
	});

	it("rejects a vote on a post that does not exist or is soft-deleted (404) and stores nothing", async () => {
		const deleted = await seedPost({ poll: POLL, deletedAt: new Date() });
		const ania = await seedUser({ name: "Ania" });

		await expect(voteOnPostPoll("p-none", ania.id, 0)).rejects.toMatchObject({
			name: "AppError",
			status: 404,
			message: "Post nie istnieje",
		});
		await expect(voteOnPostPoll(deleted.post.id, ania.id, 0)).rejects.toMatchObject({
			status: 404,
		});
		expect(await testDb().select().from(postPollVotes)).toEqual([]);
	});

	it("rejects a vote on a post without a poll (400)", async () => {
		const { post } = await seedPost();
		const ania = await seedUser({ name: "Ania" });

		await expect(voteOnPostPoll(post.id, ania.id, 0)).rejects.toMatchObject({
			name: "AppError",
			status: 400,
			message: "Ten post nie ma ankiety",
		});
	});

	it("rejects an option index outside the poll's options (400) and stores nothing", async () => {
		const { post } = await seedPost({ poll: POLL });
		const ania = await seedUser({ name: "Ania" });

		await expect(voteOnPostPoll(post.id, ania.id, 3)).rejects.toMatchObject({
			name: "AppError",
			status: 400,
			message: "Nieprawidłowa opcja głosowania",
		});
		expect(await votesOf(post.id)).toEqual([]);
	});

	it("rejects a corrupted poll payload (400)", async () => {
		const { post } = await seedPost({ poll: { question: "", options: [] } });
		const ania = await seedUser({ name: "Ania" });

		await expect(voteOnPostPoll(post.id, ania.id, 0)).rejects.toMatchObject({
			name: "AppError",
			status: 400,
			message: "Nieprawidłowa opcja głosowania",
		});
	});

	it("rejects a negative option index with 400 instead of storing it", async () => {
		const { post } = await seedPost({ poll: POLL });
		const ania = await seedUser({ name: "Ania" });

		await expect(voteOnPostPoll(post.id, ania.id, -1)).rejects.toMatchObject({ status: 400 });
		expect(await votesOf(post.id)).toEqual([]);
	});
});

describe("getPostPollResults", () => {
	it("aggregates the counts per option for every polled post and marks the viewer's vote", async () => {
		const first = await seedPost({ poll: POLL });
		const second = await seedPost({ poll: { question: "Kiedy?", options: ["Rano", "Wieczorem"] } });
		const ania = await seedUser({ name: "Ania" });
		const tomek = await seedUser({ name: "Tomek" });
		await voteOnPostPoll(first.post.id, ania.id, 0);
		await voteOnPostPoll(first.post.id, tomek.id, 2);
		await voteOnPostPoll(second.post.id, tomek.id, 1);

		const results = await getPostPollResults(
			[
				{ postId: first.post.id, poll: first.post.poll },
				{ postId: second.post.id, poll: second.post.poll },
			],
			ania.id,
		);

		expect(Object.fromEntries(results)).toEqual({
			[first.post.id]: { counts: [1, 0, 1], myVoteIndex: 0 },
			[second.post.id]: { counts: [0, 1], myVoteIndex: null },
		});
	});

	it("gives null as the viewer's vote without a viewer", async () => {
		const { post } = await seedPost({ poll: POLL });
		const ania = await seedUser({ name: "Ania" });
		await voteOnPostPoll(post.id, ania.id, 1);

		const results = await getPostPollResults([{ postId: post.id, poll: post.poll }], null);

		expect(results.get(post.id)).toEqual({ counts: [0, 1, 0], myVoteIndex: null });
	});

	it("skips posts without a poll or with a corrupted poll", async () => {
		const plain = await seedPost();
		const broken = await seedPost({ poll: { question: "", options: ["a"] } });
		const ania = await seedUser({ name: "Ania" });

		const results = await getPostPollResults(
			[
				{ postId: plain.post.id, poll: null },
				{ postId: broken.post.id, poll: broken.post.poll },
			],
			ania.id,
		);

		expect(results.size).toBe(0);
	});

	it("ignores votes outside the option range", async () => {
		const { post } = await seedPost({ poll: POLL });
		await seedRow(postPollVotes, { id: "v-high", postId: post.id, userId: "u-a", optionIndex: 7 });
		await seedRow(postPollVotes, { id: "v-low", postId: post.id, userId: "u-b", optionIndex: -1 });

		const results = await getPostPollResults([{ postId: post.id, poll: post.poll }], null);

		expect(results.get(post.id)).toEqual({ counts: [0, 0, 0], myVoteIndex: null });
	});

	it("returns an empty map for an empty input", async () => {
		expect((await getPostPollResults([], "u-1")).size).toBe(0);
	});
});
