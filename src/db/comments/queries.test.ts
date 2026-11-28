// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { eq } from "drizzle-orm";
import { seedPost, seedRow, seedUser, setupTestDb, testDb } from "@/test/db";
import {
	countCommentsByPosts,
	countRepliesByComment,
	createComment,
	getCommentById,
	listCommentsByPost,
	softDeleteComment,
	updateCommentBody,
} from "./queries";
import { canAddReply } from "./reply-rules";
import { comments } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const BASE = new Date("2026-07-14T12:00:00Z");
const MINUTE = 60_000;

function at(minutes: number): Date {
	return new Date(BASE.getTime() + minutes * MINUTE);
}

function seedComment(
	id: string,
	postId: string,
	authorId: string,
	minutes: number,
	overrides: { parentId?: string | null; deletedAt?: Date | null; body?: string } = {},
) {
	const createdAt = at(minutes);
	return seedRow(comments, {
		id,
		postId,
		authorId,
		body: overrides.body ?? `Treść ${id}`,
		parentId: overrides.parentId ?? null,
		deletedAt: overrides.deletedAt ?? null,
		createdAt,
		updatedAt: createdAt,
	});
}

function ids(list: { id: string }[]) {
	return list.map((comment) => comment.id);
}

describe("createComment", () => {
	it("stores a top-level comment and returns the stored row", async () => {
		const { post, authorId } = await seedPost();

		const comment = await createComment({ postId: post.id, authorId, body: "Fajne zdjęcie!" });

		expect(comment).toMatchObject({
			postId: post.id,
			authorId,
			body: "Fajne zdjęcie!",
			parentId: null,
			deletedAt: null,
		});
		expect(await getCommentById(comment.id)).toEqual(comment);
	});
});

describe("createComment — reply", () => {
	it("stores a comment with the given parent", async () => {
		const { post, authorId } = await seedPost();
		const parent = await createComment({ postId: post.id, authorId, body: "Komentarz" });

		const reply = await createComment({
			postId: post.id,
			parentId: parent.id,
			authorId,
			body: "Odpowiedź",
		});

		expect(reply).toMatchObject({ postId: post.id, parentId: parent.id, body: "Odpowiedź" });
		expect(await countRepliesByComment(parent.id)).toBe(1);
	});
});

describe("listCommentsByPost", () => {
	it("returns top-level comments oldest first with their authors and empty replies", async () => {
		const { post } = await seedPost();
		const ania = await seedUser({ name: "Ania" });
		const tomek = await seedUser({ name: "Tomek" });
		await seedComment("c-later", post.id, tomek.id, 10);
		await seedComment("c-earlier", post.id, ania.id, 1);

		const threads = await listCommentsByPost(post.id);

		expect(ids(threads)).toEqual(["c-earlier", "c-later"]);
		expect(threads[0]).toMatchObject({
			id: "c-earlier",
			author: { id: ania.id, name: "Ania" },
			replies: [],
		});
		expect(threads[1]).toMatchObject({ author: { id: tomek.id, name: "Tomek" } });
	});

	it("nests replies under their parent in chronological order without changing the top-level order", async () => {
		const { post } = await seedPost();
		const ania = await seedUser({ name: "Ania" });
		const tomek = await seedUser({ name: "Tomek" });
		await seedComment("c-1", post.id, ania.id, 1);
		await seedComment("r-2", post.id, tomek.id, 5, { parentId: "c-1" });
		await seedComment("r-1", post.id, ania.id, 3, { parentId: "c-1" });
		await seedComment("c-2", post.id, tomek.id, 7);

		const threads = await listCommentsByPost(post.id);

		expect(ids(threads)).toEqual(["c-1", "c-2"]);
		expect(ids(threads[0]?.replies ?? [])).toEqual(["r-1", "r-2"]);
		expect(threads[0]?.replies[1]?.author).toEqual({ id: tomek.id, name: "Tomek" });
		expect(threads[1]?.replies).toEqual([]);
	});

	it("hides soft-deleted comments together with their replies", async () => {
		const { post } = await seedPost();
		const author = await seedUser();
		const deleted = await seedComment("c-deleted", post.id, author.id, 1);
		await seedComment("r-hidden", post.id, author.id, 2, { parentId: "c-deleted" });
		await seedComment("c-live", post.id, author.id, 3);
		await softDeleteComment(deleted.id);

		const threads = await listCommentsByPost(post.id);

		expect(ids(threads)).toEqual(["c-live"]);
	});

	it("shows a reply whose parent is soft-deleted as a top-level comment", async () => {
		const { post } = await seedPost();
		const author = await seedUser();
		await seedComment("c-parent", post.id, author.id, 1, { deletedAt: at(9) });
		await seedComment("r-orphan", post.id, author.id, 5, { parentId: "c-parent" });

		const threads = await listCommentsByPost(post.id);

		expect(threads).toHaveLength(1);
		expect(threads[0]).toMatchObject({ id: "r-orphan", parentId: "c-parent", replies: [] });
	});

	it("keeps other posts' comments out and returns an empty array for a post without comments", async () => {
		const { post } = await seedPost();
		const { post: other } = await seedPost();
		const author = await seedUser();
		await seedComment("c-other", other.id, author.id, 1);

		expect(await listCommentsByPost(post.id)).toEqual([]);
		expect(await listCommentsByPost("p-none")).toEqual([]);
		expect(ids(await listCommentsByPost(other.id))).toEqual(["c-other"]);
	});

	it("gives a comment whose author row is missing an empty author", async () => {
		const { post } = await seedPost();
		await seedComment("c-ghost", post.id, "u-ghost", 1);

		const threads = await listCommentsByPost(post.id);

		expect(threads[0]?.author).toEqual({ id: "", name: "" });
	});
});

describe("getCommentById", () => {
	it("returns null for a soft-deleted or an unknown comment", async () => {
		const { post, authorId } = await seedPost();
		const deleted = await seedComment("c-deleted", post.id, authorId, 1, { deletedAt: at(2) });

		expect(await getCommentById(deleted.id)).toBeNull();
		expect(await getCommentById("c-none")).toBeNull();
	});
});

describe("updateCommentBody", () => {
	it("stores the new body, bumps updatedAt and returns the comment", async () => {
		const { post, authorId } = await seedPost();
		await seedComment("c-1", post.id, authorId, 1);
		const before = Date.now();

		const updated = await updateCommentBody("c-1", "Zmieniony komentarz");

		expect(updated).toMatchObject({
			id: "c-1",
			body: "Zmieniony komentarz",
			createdAt: at(1),
			updatedAt: expect.any(Date),
		});
		expect(updated?.updatedAt.getTime() ?? 0).toBeGreaterThanOrEqual(before);
	});

	it("returns null for a soft-deleted or an unknown comment", async () => {
		const { post, authorId } = await seedPost();
		await seedComment("c-deleted", post.id, authorId, 1, { deletedAt: at(2) });

		expect(await updateCommentBody("c-deleted", "Coś")).toBeNull();
		expect(await updateCommentBody("c-none", "Coś")).toBeNull();
	});
});

describe("softDeleteComment", () => {
	it("stamps the comment and its live replies with one deletedAt and returns the comment", async () => {
		const { post, authorId } = await seedPost();
		const parent = await seedComment("c-1", post.id, authorId, 1);
		await seedComment("r-1", post.id, authorId, 2, { parentId: "c-1" });
		await seedComment("r-already", post.id, authorId, 3, { parentId: "c-1", deletedAt: at(4) });

		const deleted = await softDeleteComment(parent.id);

		expect(deleted?.deletedAt).toBeInstanceOf(Date);
		const rows = await testDb().select().from(comments).where(eq(comments.parentId, "c-1"));
		const deletedAtById = new Map(rows.map((row) => [row.id, row.deletedAt?.toISOString()]));
		expect(deletedAtById.get("r-1")).toBe(deleted?.deletedAt?.toISOString());
		expect(deletedAtById.get("r-already")).toBe(at(4).toISOString());
	});

	it("leaves the replies of other comments alone", async () => {
		const { post, authorId } = await seedPost();
		await seedComment("c-1", post.id, authorId, 1);
		await seedComment("c-2", post.id, authorId, 1);
		const foreign = await seedComment("r-2", post.id, authorId, 2, { parentId: "c-2" });

		await softDeleteComment("c-1");

		expect(await getCommentById(foreign.id)).toEqual(foreign);
	});

	it("returns null when the comment is already deleted or unknown", async () => {
		const { post, authorId } = await seedPost();
		const deleted = await seedComment("c-1", post.id, authorId, 1, { deletedAt: at(2) });

		expect(await softDeleteComment(deleted.id)).toBeNull();
		expect(await softDeleteComment("c-none")).toBeNull();
	});
});

describe("countRepliesByComment", () => {
	it("counts only the live replies of that comment", async () => {
		const { post, authorId } = await seedPost();
		await seedComment("c-1", post.id, authorId, 1);
		await seedComment("r-1", post.id, authorId, 2, { parentId: "c-1" });
		await seedComment("r-2", post.id, authorId, 3, { parentId: "c-1", deletedAt: at(4) });
		await seedComment("c-2", post.id, authorId, 5);

		expect(await countRepliesByComment("c-1")).toBe(1);
		expect(await countRepliesByComment("c-2")).toBe(0);
		expect(await countRepliesByComment("c-none")).toBe(0);
	});
});

describe("countCommentsByPosts", () => {
	it("counts comments and replies per post, skipping deleted ones", async () => {
		const { post } = await seedPost();
		const { post: empty } = await seedPost();
		const { post: silent } = await seedPost();
		const authorId = (await seedUser()).id;
		await seedComment("p-a", post.id, authorId, 1);
		await seedComment("p-a-r", post.id, authorId, 2, { parentId: "p-a" });
		await seedComment("p-a-x", post.id, authorId, 3, { deletedAt: at(4) });
		await seedComment("silent", silent.id, authorId, 5);

		const counts = await countCommentsByPosts([post.id, empty.id, silent.id]);

		expect(Object.fromEntries(counts)).toEqual({ [post.id]: 2, [silent.id]: 1 });
	});

	it("returns an empty map for an empty list of posts", async () => {
		expect((await countCommentsByPosts([])).size).toBe(0);
	});
});

describe("canAddReply", () => {
	it("allows replies below the limit of 5 and refuses at or above it", () => {
		expect(canAddReply(0)).toBe(true);
		expect(canAddReply(4)).toBe(true);
		expect(canAddReply(5)).toBe(false);
		expect(canAddReply(6)).toBe(false);
	});
});
