// SPDX-License-Identifier: AGPL-3.0-or-later

import { File as NodeFile } from "node:buffer";
import { AppError } from "@/core/errors";
import {
	attachPostFiles,
	deletePostFilesByPost,
	detachRemovedPostFiles,
	listPostFilesByKeys,
} from "@/db/post-files/queries";
import {
	MAX_POST_FILE_BYTES,
	MAX_POST_FILE_MB,
	MAX_POST_FILE_NAME_LENGTH,
	POST_FILE_KEY_RE,
	type PostFileMeta,
} from "@/db/post-files/schema";
import {
	isFileLike,
	purgePostFiles,
	syncPostFiles,
	uploadPostFile,
	verifyPostFileKeys,
} from "./post-files";

vi.mock("@/db/post-files/queries", () => ({
	attachPostFiles: vi.fn(),
	deletePostFilesByPost: vi.fn(),
	detachRemovedPostFiles: vi.fn(),
	listPostFilesByKeys: vi.fn(),
}));

const mockAttach = vi.mocked(attachPostFiles);
const mockDeleteByPost = vi.mocked(deletePostFilesByPost);
const mockDetach = vi.mocked(detachRemovedPostFiles);
const mockListByKeys = vi.mocked(listPostFilesByKeys);

const KEY_A = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const KEY_B = "bbbbbbbb-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const KEY_C = "cccccccc-cccc-4ccc-8ddd-eeeeeeeeeeee";

function meta(key: string, name = "dokument.pdf"): PostFileMeta {
	return { key, name, size: 123, mimeType: "application/pdf" };
}

/** Stub bucketa R2: `present` to zbiór kluczy, które „istnieją” (head/get je widzą). */
function bucketStub(presentKeys: string[] = []) {
	const present = new Set(presentKeys);
	const puts: Array<{ key: string; value: File; options: R2PutOptions }> = [];
	const bucket = {
		head: vi.fn(async (key: string) => (present.has(key) ? { key, size: 10 } : null)),
		put: vi.fn(async (key: string, value: File, options: R2PutOptions) => {
			present.add(key);
			puts.push({ key, value, options });
			return { key };
		}),
		delete: vi.fn(async (key: string) => {
			present.delete(key);
		}),
	};
	return {
		bucket: bucket as unknown as R2Bucket,
		head: bucket.head,
		put: bucket.put,
		del: bucket.delete,
		puts,
	};
}

async function caught(promise: Promise<unknown>): Promise<AppError> {
	const error = await promise.then(
		() => null,
		(e: unknown) => e,
	);
	if (!(error instanceof AppError)) throw new Error("oczekiwano AppError");
	return error;
}

beforeEach(() => {
	vi.clearAllMocks();
	mockAttach.mockResolvedValue(undefined);
	mockDeleteByPost.mockResolvedValue([]);
	mockDetach.mockResolvedValue([]);
	mockListByKeys.mockResolvedValue([]);
});

describe("isFileLike", () => {
	it("rozpoznaje File z multipartu, odrzuwa stringi i null", () => {
		// jsdomowy File nie ma arrayBuffer() — jak w teście endpointu uploadu bierzemy File z Node.
		const file = new NodeFile(["abc"], "a.txt") as unknown as File;
		expect(isFileLike(file)).toBe(true);
		expect(isFileLike("abc")).toBe(false);
		expect(isFileLike(null)).toBe(false);
	});
});

describe("uploadPostFile", () => {
	it("zapisuje bajty pod świeżym UUID z typem i nazwą w metadanych, zwraca metadane do attachu", async () => {
		const { bucket, put, puts } = bucketStub();

		const result = await uploadPostFile(
			bucket,
			new File(["abc"], "notatka.txt", { type: "text/plain" }),
		);

		expect(result).toEqual({
			key: expect.stringMatching(POST_FILE_KEY_RE),
			name: "notatka.txt",
			size: 3,
			mimeType: "text/plain",
		});
		expect(put).toHaveBeenCalledTimes(1);
		expect(puts[0]?.key).toBe(result.key);
		expect(puts[0]?.value.name).toBe("notatka.txt");
		expect(puts[0]?.options).toEqual({
			httpMetadata: { contentType: "text/plain" },
			customMetadata: { name: "notatka.txt" },
		});
	});

	it("brak nazwy → „plik”, brak typu → application/octet-stream", async () => {
		const { bucket, put } = bucketStub();

		const result = await uploadPostFile(bucket, new File(["abc"], "", { type: "" }));

		expect(result.name).toBe("plik");
		expect(result.mimeType).toBe("application/octet-stream");
		expect(put).toHaveBeenCalledWith(
			result.key,
			expect.any(File),
			expect.objectContaining({ customMetadata: { name: "plik" } }),
		);
	});

	it(`ucina nazwę do ${MAX_POST_FILE_NAME_LENGTH} znaków`, async () => {
		const { bucket } = bucketStub();

		const result = await uploadPostFile(bucket, new File(["abc"], `${"a".repeat(250)}.txt`));

		expect(result.name).toHaveLength(MAX_POST_FILE_NAME_LENGTH);
	});

	it(`plik powyżej ${MAX_POST_FILE_MB} MB → AppError 400 z limitem w komunikacie, bez zapisu`, async () => {
		const { bucket, put } = bucketStub();
		const file = new File(["abc"], "duzy.bin");
		Object.defineProperty(file, "size", { value: MAX_POST_FILE_BYTES + 1 });

		const error = await caught(uploadPostFile(bucket, file));

		expect(error.status).toBe(400);
		expect(error.message).toBe(`Plik "duzy.bin" przekracza limit ${MAX_POST_FILE_MB} MB`);
		expect(put).not.toHaveBeenCalled();
	});

	it("plik dokładnie na limicie przechodzi", async () => {
		const { bucket } = bucketStub();
		const file = new File(["abc"], "granica.bin");
		Object.defineProperty(file, "size", { value: MAX_POST_FILE_BYTES });

		await expect(uploadPostFile(bucket, file)).resolves.toMatchObject({
			size: MAX_POST_FILE_BYTES,
		});
	});

	it("video/* → AppError 400, bez zapisu", async () => {
		const { bucket, put } = bucketStub();

		const error = await caught(
			uploadPostFile(bucket, new File(["abc"], "kotek.mp4", { type: "video/mp4" })),
		);

		expect(error.status).toBe(400);
		expect(error.message).toBe('Plik "kotek.mp4" — pliki wideo nie są obsługiwane');
		expect(put).not.toHaveBeenCalled();
	});
});

describe("verifyPostFileKeys", () => {
	it("wszystkie klucze istnieją → przechodzi, head per klucz", async () => {
		const { bucket, head } = bucketStub([KEY_A, KEY_B]);

		await expect(verifyPostFileKeys(bucket, [KEY_A, KEY_B])).resolves.toBeUndefined();
		expect(head).toHaveBeenCalledTimes(2);
	});

	it("brakujący klucz → AppError 400 z komunikatem o ponownym wysłaniu", async () => {
		const { bucket } = bucketStub([KEY_A]);

		const error = await caught(verifyPostFileKeys(bucket, [KEY_A, KEY_B]));

		expect(error.status).toBe(400);
		expect(error.message).toBe("Plik nie został znaleziony — spróbuj wysłać go ponownie");
	});

	it("pusta lista → przechodzi bez headów", async () => {
		const { bucket, head } = bucketStub();

		await expect(verifyPostFileKeys(bucket, [])).resolves.toBeUndefined();
		expect(head).not.toHaveBeenCalled();
	});
});

describe("syncPostFiles", () => {
	it("duplikat klucza na liście → AppError 400 „Ten sam plik…”, bez zapisów", async () => {
		const { bucket } = bucketStub([KEY_A]);

		const error = await caught(syncPostFiles(bucket, "post-1", [meta(KEY_A), meta(KEY_A)]));

		expect(error.status).toBe(400);
		expect(error.message).toBe("Ten sam plik jest przyczepiony dwukrotnie");
		expect(mockListByKeys).not.toHaveBeenCalled();
		expect(mockAttach).not.toHaveBeenCalled();
		expect(mockDetach).not.toHaveBeenCalled();
	});

	it("klucz przyczepiony do innego posta → AppError 400, bez zapisów", async () => {
		const { bucket } = bucketStub([KEY_B]);
		mockListByKeys.mockResolvedValue([{ key: KEY_B, postId: "post-inny" }] as never);

		const error = await caught(syncPostFiles(bucket, "post-1", [meta(KEY_B)]));

		expect(error.status).toBe(400);
		expect(error.message).toBe("Plik jest już przyczepiony do innego posta");
		expect(mockAttach).not.toHaveBeenCalled();
		expect(mockDetach).not.toHaveBeenCalled();
	});

	it("nowy klucz nieistniejący w R2 → AppError 400 (head), attach i detach niewołane", async () => {
		const { bucket } = bucketStub();

		const error = await caught(syncPostFiles(bucket, "post-1", [meta(KEY_A)]));

		expect(error.status).toBe(400);
		expect(error.message).toBe("Plik nie został znaleziony — spróbuj wysłać go ponownie");
		expect(mockAttach).not.toHaveBeenCalled();
		expect(mockDetach).not.toHaveBeenCalled();
	});

	it("własne klucze nie są weryfikowane headem — tylko nowe", async () => {
		const { bucket, head } = bucketStub([KEY_A, KEY_B]);
		mockListByKeys.mockResolvedValue([{ key: KEY_A, postId: "post-1" }] as never);

		await syncPostFiles(bucket, "post-1", [meta(KEY_A), meta(KEY_B)]);

		expect(head).toHaveBeenCalledTimes(1);
		expect(head).toHaveBeenCalledWith(KEY_B);
	});

	it("dokłada nowe, zostawia własne, nic nie usuwa (detach nic nie zwraca → bez kasowania z R2)", async () => {
		const { bucket, del } = bucketStub([KEY_A, KEY_B]);
		mockListByKeys.mockResolvedValue([{ key: KEY_A, postId: "post-1" }] as never);
		mockDetach.mockResolvedValue([]);

		await syncPostFiles(bucket, "post-1", [meta(KEY_A), meta(KEY_B)]);

		expect(mockAttach).toHaveBeenCalledWith("post-1", [meta(KEY_B)]);
		expect(mockDetach).toHaveBeenCalledWith("post-1", [KEY_A, KEY_B]);
		expect(del).not.toHaveBeenCalled();
	});

	it("klucz odbrany z listy: detach zwraca klucz, a obiekt znika z R2 dopiero po nim", async () => {
		const { bucket, del } = bucketStub([KEY_A, KEY_C]);
		mockListByKeys.mockResolvedValue([
			{ key: KEY_A, postId: "post-1" },
			{ key: KEY_C, postId: "post-1" },
		] as never);
		mockDetach.mockResolvedValue([KEY_C]);

		await syncPostFiles(bucket, "post-1", [meta(KEY_A)]);

		expect(mockAttach).not.toHaveBeenCalled();
		expect(mockDetach).toHaveBeenCalledWith("post-1", [KEY_A]);
		expect(del).toHaveBeenCalledTimes(1);
		expect(del).toHaveBeenCalledWith(KEY_C);
		expect(mockDetach.mock.invocationCallOrder[0]).toBeLessThan(del.mock.invocationCallOrder[0]);
	});
});

describe("purgePostFiles", () => {
	it("kasuje wiersze w bazie, potem obiekty z R2 (w tej kolejności)", async () => {
		const { bucket, del } = bucketStub([KEY_A, KEY_B]);
		mockDeleteByPost.mockResolvedValue([KEY_A, KEY_B]);

		await purgePostFiles(bucket, "post-1");

		expect(mockDeleteByPost).toHaveBeenCalledWith("post-1");
		expect(del).toHaveBeenCalledTimes(2);
		expect(del).toHaveBeenCalledWith(KEY_A);
		expect(del).toHaveBeenCalledWith(KEY_B);
		expect(mockDeleteByPost.mock.invocationCallOrder[0]).toBeLessThan(
			del.mock.invocationCallOrder[0],
		);
	});

	it("post bez plików → nic do skasowania w R2", async () => {
		const { bucket, del } = bucketStub();

		await purgePostFiles(bucket, "post-1");

		expect(del).not.toHaveBeenCalled();
	});
});
