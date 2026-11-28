// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { seedPost, setupTestDb } from "@/test/db";
import {
	attachPostFiles,
	deletePostFilesByPost,
	detachRemovedPostFiles,
	getPostFile,
	listPostFiles,
	listPostFilesByKeys,
	listPostFilesByPostIds,
} from "./queries";
import type { PostFileMeta } from "./schema";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const KEY_A = "00000000-0000-4000-8000-00000000000a";
const KEY_B = "00000000-0000-4000-8000-00000000000b";
const KEY_C = "00000000-0000-4000-8000-00000000000c";
const KEY_D = "00000000-0000-4000-8000-00000000000d";

function file(key: string, name: string): PostFileMeta {
	return { key, name, size: 1024, mimeType: "application/pdf" };
}

function keys(files: { key: string }[]) {
	return files.map((entry) => entry.key);
}

async function seedPostWithFiles() {
	const { post } = await seedPost();
	await attachPostFiles(post.id, [
		file(KEY_A, "menu.pdf"),
		file(KEY_B, "mapa.jpg"),
		file(KEY_C, "lista.txt"),
	]);
	return post;
}

describe("attachPostFiles", () => {
	it("stores the files for the post in attach order with their metadata", async () => {
		const { post } = await seedPost();

		await attachPostFiles(post.id, [file(KEY_A, "menu.pdf"), file(KEY_B, "mapa.jpg")]);

		const stored = await listPostFiles(post.id);
		expect(keys(stored)).toEqual([KEY_A, KEY_B]);
		expect(stored[0]).toMatchObject({
			key: KEY_A,
			name: "menu.pdf",
			size: 1024,
			mimeType: "application/pdf",
		});
		expect(stored.every((entry) => typeof entry.id === "string")).toBe(true);
	});

	it("does nothing for an empty list", async () => {
		const { post } = await seedPost();

		await attachPostFiles(post.id, []);

		expect(await listPostFiles(post.id)).toEqual([]);
	});
});

describe("listPostFiles", () => {
	it("returns an empty array for a post without files", async () => {
		const { post } = await seedPost();

		expect(await listPostFiles(post.id)).toEqual([]);
	});
});

describe("listPostFilesByPostIds", () => {
	it("groups the files per post and leaves posts without files without a key", async () => {
		const post = await seedPostWithFiles();
		const { post: empty } = await seedPost();

		const map = await listPostFilesByPostIds([post.id, empty.id]);

		expect(keys(map.get(post.id) ?? [])).toEqual([KEY_A, KEY_B, KEY_C]);
		expect(map.has(empty.id)).toBe(false);
	});

	it("returns an empty map for an empty list", async () => {
		expect((await listPostFilesByPostIds([])).size).toBe(0);
	});
});

describe("getPostFile", () => {
	it("returns a file only through its own post", async () => {
		const post = await seedPostWithFiles();
		const { post: other } = await seedPost();
		const [stored] = await listPostFiles(post.id);
		const fileId = stored?.id ?? "f-missing";

		expect(await getPostFile(post.id, fileId)).toMatchObject({
			id: fileId,
			key: KEY_A,
			name: "menu.pdf",
		});
		expect(await getPostFile(other.id, fileId)).toBeNull();
		expect(await getPostFile(post.id, "f-none")).toBeNull();
	});
});

describe("listPostFilesByKeys", () => {
	it("returns the owner of every known key and skips unknown ones", async () => {
		const post = await seedPostWithFiles();

		const owners = await listPostFilesByKeys([KEY_A, KEY_D]);

		expect(owners).toEqual([{ key: KEY_A, postId: post.id }]);
		expect(await listPostFilesByKeys([])).toEqual([]);
	});
});

describe("detachRemovedPostFiles", () => {
	it("removes the post's files whose keys are not kept, returns their keys and leaves other posts alone", async () => {
		const post = await seedPostWithFiles();
		const { post: other } = await seedPost();
		await attachPostFiles(other.id, [file(KEY_D, "inny.pdf")]);

		const removed = await detachRemovedPostFiles(post.id, [KEY_B]);

		expect(removed.sort()).toEqual([KEY_A, KEY_C]);
		expect(keys(await listPostFiles(post.id))).toEqual([KEY_B]);
		expect(keys(await listPostFiles(other.id))).toEqual([KEY_D]);
	});

	it("removes every file of the post when nothing is kept", async () => {
		const post = await seedPostWithFiles();

		const removed = await detachRemovedPostFiles(post.id, []);

		expect(removed.sort()).toEqual([KEY_A, KEY_B, KEY_C]);
		expect(await listPostFiles(post.id)).toEqual([]);
	});
});

describe("deletePostFilesByPost", () => {
	it("removes all files of the post, returns their keys and leaves other posts alone", async () => {
		const post = await seedPostWithFiles();
		const { post: other } = await seedPost();
		await attachPostFiles(other.id, [file(KEY_D, "inny.pdf")]);

		const removed = await deletePostFilesByPost(post.id);

		expect(removed.sort()).toEqual([KEY_A, KEY_B, KEY_C]);
		expect(await listPostFiles(post.id)).toEqual([]);
		expect(keys(await listPostFiles(other.id))).toEqual([KEY_D]);
	});
});
