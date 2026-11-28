// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node

import { postFiles } from "@/db/post-files/table";
import { seedPost, seedRow, setupTestDb } from "@/test/db";
import { postPollVotes, posts } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

describe("posts constraints", () => {
	it("fills videos with an empty array and leaves poll and location null", async () => {
		const post = await seedRow(posts, { id: "p-1", authorId: "u-1" });

		expect(post.videos).toEqual([]);
		expect(post.poll).toBeNull();
		expect(post.location).toBeNull();
		expect(post.deletedAt).toBeNull();
	});
});

describe("post_poll_votes constraints", () => {
	it("rejects a second vote of the same user on the same poll (unique post_id + user_id)", async () => {
		const { post } = await seedPost({ poll: { question: "q", options: ["a", "b"] } });
		await seedRow(postPollVotes, { id: "v-1", postId: post.id, userId: "u-1", optionIndex: 0 });

		await expect(
			seedRow(postPollVotes, { id: "v-2", postId: post.id, userId: "u-1", optionIndex: 1 }),
		).rejects.toMatchObject({
			cause: { code: "23505", constraint: "post_poll_votes_post_user_idx" },
		});
	});
});

describe("post_files constraints", () => {
	it("rejects the same R2 key attached twice (unique key)", async () => {
		const KEY = "0f0e0d0c-0b0a-0908-0706-050403020100";
		await seedRow(postFiles, {
			id: "f-1",
			postId: "p-1",
			key: KEY,
			name: "a.pdf",
			size: 10,
			mimeType: "application/pdf",
		});

		await expect(
			seedRow(postFiles, {
				id: "f-2",
				postId: "p-2",
				key: KEY,
				name: "b.pdf",
				size: 20,
				mimeType: "application/pdf",
			}),
		).rejects.toMatchObject({
			cause: { code: "23505", constraint: "post_files_key_idx" },
		});
	});
});
