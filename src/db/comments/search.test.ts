// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { seedPost, seedRow, seedUser, setupTestDb } from "@/test/db";
import { searchComments } from "./search";
import { comments } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const DAY = 86_400_000;
const BASE = new Date("2026-09-01T12:00:00Z");

/** Komentarz pod własnym postem własnego autora — niezależny od innych fixture'ów. */
async function seedComment(input: {
	body: string;
	authorName?: string | null;
	createdAt?: Date;
	deletedAt?: Date | null;
	postDeletedAt?: Date | null;
}) {
	const { createdAt = BASE, postDeletedAt = null } = input;
	const authorName = input.authorName ?? "Anonim";
	const authorId = input.authorName === null ? "u-gone" : (await seedUser({ name: authorName })).id;
	const postAuthor = await seedUser();
	const { post } = await seedPost({ authorId: postAuthor.id, deletedAt: postDeletedAt });
	const comment = await seedRow(comments, {
		id: crypto.randomUUID(),
		postId: post.id,
		authorId,
		body: input.body,
		deletedAt: input.deletedAt ?? null,
		createdAt,
		updatedAt: createdAt,
	});
	return { comment, post, authorName };
}

function ids(result: { id: string }[]) {
	return result.map((comment) => comment.id);
}

describe("searchComments", () => {
	it("ranks comments by the number of tokens hit in the body or the author name", async () => {
		const both = await seedComment({
			body: "Piękny zachód słońca",
			authorName: "Mama",
			createdAt: new Date(BASE.getTime() - DAY),
		});
		const one = await seedComment({ body: "Zachód w górach", authorName: "Tata", createdAt: BASE });
		await seedComment({ body: "Kolacja u babci", authorName: "Babcia" });

		const result = await searchComments("zachód słońca", 8);

		expect(ids(result)).toEqual([both.comment.id, one.comment.id]);
	});

	it("resolves a tie by the newer comment", async () => {
		const older = await seedComment({
			body: "Piękny zachód",
			authorName: "Mama",
			createdAt: new Date(BASE.getTime() - 2 * DAY),
		});
		const newer = await seedComment({
			body: "Zachód nad morzem",
			authorName: "Tata",
			createdAt: new Date(BASE.getTime() - DAY),
		});

		const result = await searchComments("zachód", 8);

		expect(ids(result)).toEqual([newer.comment.id, older.comment.id]);
	});

	it("finds a comment by the author's name and returns only its metadata with the post id", async () => {
		const mamas = await seedComment({ body: "Nic o temacie", authorName: "Mama" });
		await seedComment({ body: "Też nic", authorName: "Tata" });

		const result = await searchComments("mama", 8);

		expect(result).toEqual([
			{
				id: mamas.comment.id,
				postId: mamas.post.id,
				body: "Nic o temacie",
				authorName: "Mama",
				createdAt: BASE,
			},
		]);
	});

	it("leaves soft-deleted comments out", async () => {
		await seedComment({ body: "Zachód słońca", deletedAt: new Date() });

		expect(await searchComments("zachód", 8)).toEqual([]);
	});

	it("leaves comments of soft-deleted posts out — the result links to the post", async () => {
		const deletedPost = await seedComment({ body: "Zachód słońca", postDeletedAt: new Date() });
		const live = await seedComment({ body: "Zachód w górach" });

		const result = await searchComments("zachód", 8);

		expect(ids(result)).toEqual([live.comment.id]);
		expect(deletedPost.post.deletedAt).toBeInstanceOf(Date);
	});

	it("keeps the result within the limit", async () => {
		const first = await seedComment({ body: "Zachód słońca", createdAt: BASE });
		const second = await seedComment({
			body: "Zachód w górach",
			createdAt: new Date(BASE.getTime() - DAY),
		});
		await seedComment({ body: "Zachód nad morzem", createdAt: new Date(BASE.getTime() - 2 * DAY) });

		const result = await searchComments("zachód", 2);

		expect(ids(result)).toEqual([first.comment.id, second.comment.id]);
	});

	it("returns an empty list for a query without tokens or a non-positive limit", async () => {
		await seedComment({ body: "Zachód słońca" });

		expect(await searchComments("!!! ...", 8)).toEqual([]);
		expect(await searchComments("zachód", 0)).toEqual([]);
	});
});
