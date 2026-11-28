// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { seedRow, seedUser, setupTestDb } from "@/test/db";
import { searchAlbums } from "./search";
import { albums } from "./table";

setupTestDb();

vi.mock("@/db/setup", async () => {
	const { testDb } = await import("@/test/db");
	return { getDb: () => testDb() };
});

const DAY = 86_400_000;
const BASE = new Date("2026-09-01T12:00:00Z");

async function seedAlbumWithCreator(title: string, creatorName: string | null, createdAt: Date) {
	const creatorId = creatorName ? (await seedUser({ name: creatorName })).id : "u-gone";
	const album = await seedRow(albums, {
		id: crypto.randomUUID(),
		creatorId,
		title,
		createdAt,
	});
	return { album, creatorName: creatorName ?? "" };
}

function ids(result: { id: string }[]) {
	return result.map((album) => album.id);
}

describe("searchAlbums", () => {
	it("ranks albums by the number of tokens hit in the title or the creator name", async () => {
		const both = await seedAlbumWithCreator(
			"Wakacje nad morzem",
			"Mama",
			new Date(BASE.getTime() - DAY),
		);
		const one = await seedAlbumWithCreator("Wakacje w górach", "Tata", BASE);
		await seedAlbumWithCreator("Kolacja u babci", "Babcia", BASE);

		const result = await searchAlbums("wakacje morzem", 8);

		expect(ids(result)).toEqual([both.album.id, one.album.id]);
	});

	it("resolves a tie by the newer album", async () => {
		const older = await seedAlbumWithCreator(
			"Wakacje nad morzem",
			"Mama",
			new Date(BASE.getTime() - 2 * DAY),
		);
		const newer = await seedAlbumWithCreator(
			"Morze i wakacje",
			"Tata",
			new Date(BASE.getTime() - DAY),
		);

		const result = await searchAlbums("wakacje morze", 8);

		expect(ids(result)).toEqual([newer.album.id, older.album.id]);
	});

	it("finds albums by the creator's name even when the title does not match", async () => {
		const mamas = await seedAlbumWithCreator("Bez słowa kluczowego", "Mama", BASE);
		await seedAlbumWithCreator("Też nic", "Tata", BASE);

		const result = await searchAlbums("mama", 8);

		expect(ids(result)).toEqual([mamas.album.id]);
	});

	it("returns only the metadata of each match", async () => {
		const { album, creatorName } = await seedAlbumWithCreator("Wakacje nad morzem", "Mama", BASE);

		expect(await searchAlbums("wakacje", 8)).toEqual([
			{ id: album.id, title: "Wakacje nad morzem", creatorName, createdAt: BASE },
		]);
	});

	it("gives an album whose creator row is gone an empty creator name", async () => {
		const { album } = await seedAlbumWithCreator("Wakacje", null, BASE);

		const result = await searchAlbums("wakacje", 8);

		expect(result).toEqual([{ id: album.id, title: "Wakacje", creatorName: "", createdAt: BASE }]);
	});

	it("keeps the result within the limit", async () => {
		const first = await seedAlbumWithCreator("Wakacje", "Mama", BASE);
		const second = await seedAlbumWithCreator("Wakacje", "Tata", new Date(BASE.getTime() - DAY));
		await seedAlbumWithCreator("Wakacje", "Babcia", new Date(BASE.getTime() - 2 * DAY));

		const result = await searchAlbums("wakacje", 2);

		expect(ids(result)).toEqual([first.album.id, second.album.id]);
	});

	it("returns an empty list for a query without tokens or a non-positive limit", async () => {
		await seedAlbumWithCreator("Wakacje", "Mama", BASE);

		expect(await searchAlbums("!!! ...", 8)).toEqual([]);
		expect(await searchAlbums("wakacje", 0)).toEqual([]);
		expect(await searchAlbums("wakacje", -1)).toEqual([]);
	});
});
