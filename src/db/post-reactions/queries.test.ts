// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node

import { comments } from "@/db/comments/table";
import { seedPost, seedRow, seedUser, setupTestDb } from "@/test/db";
import {
	deleteReaction,
	getReactionCounts,
	getReactionsWithUsers,
	getUserReaction,
	upsertReaction,
} from "./queries";
import { postReactions } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const OLD = new Date("2026-01-01T10:00:00Z");

async function seedTarget() {
	const { post, authorId } = await seedPost();
	const comment = await seedRow(comments, {
		id: "c-1",
		postId: post.id,
		authorId,
		body: "Komentarz",
	});
	const postTarget = { kind: "post", postId: post.id } as const;
	const commentTarget = { kind: "comment", postId: post.id, commentId: comment.id } as const;
	return { post, authorId, comment, postTarget, commentTarget };
}

describe("upsertReaction", () => {
	it("stores a post-level reaction with comment_id null and returns the stored row", async () => {
		const { postTarget } = await seedTarget();
		const user = await seedUser();

		const reaction = await upsertReaction({
			target: postTarget,
			userId: user.id,
			reactionType: "heart",
		});

		expect(reaction).toMatchObject({
			postId: postTarget.postId,
			commentId: null,
			userId: user.id,
			reactionType: "heart",
		});
		expect(await getUserReaction(postTarget, user.id)).toEqual(reaction);
	});

	it("changes the type of an existing reaction instead of adding a second row", async () => {
		const { postTarget } = await seedTarget();
		const user = await seedUser();
		await seedRow(postReactions, {
			id: "r-1",
			postId: postTarget.postId,
			userId: user.id,
			reactionType: "heart",
			createdAt: OLD,
			updatedAt: OLD,
		});
		const before = Date.now();

		const changed = await upsertReaction({
			target: postTarget,
			userId: user.id,
			reactionType: "flame",
		});

		expect(changed).toMatchObject({ id: "r-1", reactionType: "flame", createdAt: OLD });
		expect(changed.updatedAt.getTime()).toBeGreaterThanOrEqual(before);
		expect(await getReactionCounts(postTarget)).toEqual(new Map([["flame", 1]]));
	});

	it("keeps the reactions of different users apart", async () => {
		const { postTarget } = await seedTarget();
		const ania = await seedUser({ name: "Ania" });
		const tomek = await seedUser({ name: "Tomek" });

		await upsertReaction({ target: postTarget, userId: ania.id, reactionType: "heart" });
		await upsertReaction({ target: postTarget, userId: tomek.id, reactionType: "heart" });

		expect(await getReactionCounts(postTarget)).toEqual(new Map([["heart", 2]]));
	});

	it("stores a comment-level reaction bound to that comment", async () => {
		const { commentTarget } = await seedTarget();
		const user = await seedUser();

		const reaction = await upsertReaction({
			target: commentTarget,
			userId: user.id,
			reactionType: "laugh",
		});

		expect(reaction).toMatchObject({
			postId: commentTarget.postId,
			commentId: commentTarget.commentId,
			reactionType: "laugh",
		});
		expect(await getUserReaction(commentTarget, user.id)).toEqual(reaction);
	});

	it("lets the same user react to the post and to its comment separately", async () => {
		const { postTarget, commentTarget } = await seedTarget();
		const user = await seedUser();

		const onPost = await upsertReaction({
			target: postTarget,
			userId: user.id,
			reactionType: "heart",
		});
		const onComment = await upsertReaction({
			target: commentTarget,
			userId: user.id,
			reactionType: "wow",
		});

		expect(onPost.commentId).toBeNull();
		expect(onComment.commentId).toBe(commentTarget.commentId);
		expect(await getUserReaction(postTarget, user.id)).toEqual(onPost);
		expect(await getUserReaction(commentTarget, user.id)).toEqual(onComment);
	});
});

describe("deleteReaction", () => {
	it("removes the user's reaction and reports that it existed", async () => {
		const { postTarget } = await seedTarget();
		const user = await seedUser();
		await upsertReaction({ target: postTarget, userId: user.id, reactionType: "heart" });

		expect(await deleteReaction(postTarget, user.id)).toBe(true);
		expect(await getUserReaction(postTarget, user.id)).toBeNull();
	});

	it("returns false when there is nothing to remove", async () => {
		const { postTarget, commentTarget } = await seedTarget();
		const user = await seedUser();
		await upsertReaction({ target: postTarget, userId: user.id, reactionType: "heart" });

		expect(await deleteReaction(postTarget, "u-nobody")).toBe(false);
		expect(await deleteReaction(commentTarget, user.id)).toBe(false);
	});

	it("does not touch other users' reactions or the user's comment-level reaction", async () => {
		const { postTarget, commentTarget } = await seedTarget();
		const user = await seedUser({ name: "Ania" });
		const other = await seedUser({ name: "Tomek" });
		const onComment = await upsertReaction({
			target: commentTarget,
			userId: user.id,
			reactionType: "wow",
		});
		const ofOther = await upsertReaction({
			target: postTarget,
			userId: other.id,
			reactionType: "heart",
		});
		await upsertReaction({ target: postTarget, userId: user.id, reactionType: "heart" });

		await deleteReaction(postTarget, user.id);

		expect(await getUserReaction(commentTarget, user.id)).toEqual(onComment);
		expect(await getUserReaction(postTarget, other.id)).toEqual(ofOther);
		expect(await getReactionCounts(postTarget)).toEqual(new Map([["heart", 1]]));
	});
});

describe("getReactionCounts", () => {
	it("counts post-level reactions per type and ignores comment-level ones", async () => {
		const { postTarget, commentTarget } = await seedTarget();
		const first = await seedUser();
		const second = await seedUser();
		const third = await seedUser();
		await upsertReaction({ target: postTarget, userId: first.id, reactionType: "heart" });
		await upsertReaction({ target: postTarget, userId: second.id, reactionType: "heart" });
		await upsertReaction({ target: postTarget, userId: third.id, reactionType: "flame" });
		await upsertReaction({ target: commentTarget, userId: first.id, reactionType: "laugh" });

		const counts = await getReactionCounts(postTarget);

		expect(Object.fromEntries(counts)).toEqual({ heart: 2, flame: 1 });
		expect(Object.fromEntries(await getReactionCounts(commentTarget))).toEqual({ laugh: 1 });
	});

	it("returns an empty map when nobody reacted", async () => {
		const { postTarget } = await seedTarget();

		expect((await getReactionCounts(postTarget)).size).toBe(0);
	});
});

describe("getUserReaction", () => {
	it("returns null for a user without a reaction on the target", async () => {
		const { postTarget } = await seedTarget();
		const user = await seedUser();
		const other = await seedUser();
		await upsertReaction({ target: postTarget, userId: other.id, reactionType: "heart" });

		expect(await getUserReaction(postTarget, user.id)).toBeNull();
	});
});

describe("getReactionsWithUsers", () => {
	it("joins the author names and reports a missing user as null", async () => {
		const { postTarget } = await seedTarget();
		const ania = await seedUser({ name: "Ania" });
		await upsertReaction({ target: postTarget, userId: ania.id, reactionType: "heart" });
		await seedRow(postReactions, {
			id: "r-ghost",
			postId: postTarget.postId,
			userId: "u-ghost",
			reactionType: "flame",
		});

		const reactions = await getReactionsWithUsers(postTarget);

		expect(reactions).toHaveLength(2);
		expect(reactions).toEqual(
			expect.arrayContaining([
				expect.objectContaining({ userId: ania.id, reactionType: "heart", user: { name: "Ania" } }),
				expect.objectContaining({ userId: "u-ghost", reactionType: "flame", user: null }),
			]),
		);
	});

	it("returns an empty array for a target without reactions", async () => {
		const { postTarget } = await seedTarget();

		expect(await getReactionsWithUsers(postTarget)).toEqual([]);
	});
});
