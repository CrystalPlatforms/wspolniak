// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { eq } from "drizzle-orm";
import { comments } from "@/db/comments/table";
import { seedPost, seedRow, seedUser, setupTestDb, testDb } from "@/test/db";
import { createMentions, deleteMentionsByPost } from "./queries";
import { mentions } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

async function storedMentions(postId: string) {
	return testDb()
		.select()
		.from(mentions)
		.where(eq(mentions.postId, postId))
		.orderBy(mentions.userId);
}

describe("createMentions", () => {
	it("stores one row per mentioned user and returns the stored rows", async () => {
		const { post } = await seedPost();
		const ania = await seedUser({ name: "Ania" });
		const tomek = await seedUser({ name: "Tomek" });

		const created = await createMentions({
			postId: post.id,
			commentId: "c-1",
			userIds: [ania.id, tomek.id],
		});

		expect(created).toHaveLength(2);
		expect(created.map((mention) => mention.userId).sort()).toEqual([ania.id, tomek.id].sort());
		expect(created.every((mention) => mention.commentId === "c-1" && mention.id)).toBe(true);
		expect(await storedMentions(post.id)).toEqual(expect.arrayContaining(created));
		expect(await storedMentions(post.id)).toHaveLength(2);
	});

	it("stores a user mentioned twice only once", async () => {
		const { post } = await seedPost();
		const ania = await seedUser({ name: "Ania" });

		const created = await createMentions({
			postId: post.id,
			commentId: "c-1",
			userIds: [ania.id, ania.id, ania.id],
		});

		expect(created).toHaveLength(1);
		expect(await storedMentions(post.id)).toHaveLength(1);
	});

	it("stores nothing and returns an empty array for an empty user list", async () => {
		const { post } = await seedPost();

		expect(await createMentions({ postId: post.id, commentId: null, userIds: [] })).toEqual([]);
		expect(await storedMentions(post.id)).toEqual([]);
	});

	it("keeps a post-level mention and a comment-level mention of the same user apart", async () => {
		const { post } = await seedPost();
		const user = await seedUser();
		const comment = await seedRow(comments, {
			id: "c-1",
			postId: post.id,
			authorId: user.id,
			body: "Hej",
		});

		const postLevel = await createMentions({
			postId: post.id,
			commentId: null,
			userIds: [user.id],
		});
		const commentLevel = await createMentions({
			postId: post.id,
			commentId: comment.id,
			userIds: [user.id],
		});

		expect(postLevel[0]).toMatchObject({ postId: post.id, commentId: null, userId: user.id });
		expect(commentLevel[0]).toMatchObject({ postId: post.id, commentId: "c-1", userId: user.id });
		expect(await storedMentions(post.id)).toHaveLength(2);
	});
});

describe("deleteMentionsByPost", () => {
	it("removes every mention of the post, on both levels, and leaves other posts alone", async () => {
		const { post } = await seedPost();
		const { post: other } = await seedPost();
		const user = await seedUser();
		await createMentions({ postId: post.id, commentId: null, userIds: [user.id] });
		await createMentions({ postId: post.id, commentId: "c-1", userIds: [user.id] });
		const kept = await createMentions({ postId: other.id, commentId: null, userIds: [user.id] });

		await deleteMentionsByPost(post.id);

		expect(await storedMentions(post.id)).toEqual([]);
		expect(await storedMentions(other.id)).toEqual(kept);
	});
});
