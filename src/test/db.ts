// SPDX-License-Identifier: AGPL-3.0-or-later
import { PGlite } from "@electric-sql/pglite";
import { pushSchema } from "drizzle-kit/api";
import { getTableName, type InferInsertModel, type InferSelectModel, is, sql } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import type { Role } from "@/db/identity/table";
import { users } from "@/db/identity/table";
import type { PostLocationPayload, PostPollPayload, PostVideoEntry } from "@/db/posts/schema";
import { postImages, posts } from "@/db/posts/table";
import * as schema from "@/db/schema";

/**
 * Prawdziwy Postgres w pamięci (PGlite) dla testów warstwy DB.
 *
 * Jeden plik testu = jedna baza: schemat wypychany raz z definicji tabel
 * (`@/db/schema` — te samych, z których drizzle-kit generuje migracje), tabele
 * czyszczone przed każdym testem. Funkcje query dostają ją przez dotychczasowy
 * szew `getDb()`:
 *
 * ```ts
 * // @vitest-environment node
 * import { seedPost, seedUser, setupTestDb } from "@/test/db";
 *
 * setupTestDb();
 * vi.mock("@/db/setup", async () => {
 * 	const { testDb } = await import("@/test/db");
 * 	return { getDb: () => testDb() };
 * });
 * ```
 *
 * Środowisko pliku musi być `node` (`@vitest-environment`): PGlite to WASM
 * uruchamiany w Node, nie w jsdom. `setupTestDb()` wołaj na najwyższym poziomie
 * pliku testu (rejestruje hooki); dane seeduj wewnątrz testów — `beforeEach`
 * czyści wszystkie tabele, więc wiersze z `beforeAll` zniknęłyby przed testem.
 */

export type TestDb = PgliteDatabase;
export type UserRow = InferSelectModel<typeof users>;
export type PostRow = InferSelectModel<typeof posts>;
export type PostImageRow = InferSelectModel<typeof postImages>;

let client: PGlite | undefined;
let db: TestDb | undefined;

const ALL_TABLES = Object.values(schema)
	.filter((value) => is(value, PgTable))
	.map(getTableName);

/** Rejestruje hooki Vitest: baza powstaje w beforeAll, truncate w beforeEach. */
export function setupTestDb(): void {
	beforeAll(async () => {
		await createDb();
	}, 60_000);
	beforeEach(async () => {
		await testDb().execute(
			sql.raw(`truncate table ${ALL_TABLES.map((name) => `"${name}"`).join(", ")}`),
		);
	});
	afterAll(async () => {
		await client?.close();
		client = undefined;
		db = undefined;
	});
}

/**
 * Baza bieżącego pliku testu — trafia do kodu domeny przez zamockowane `getDb()`.
 * Ten sam query builder co w produkcji, tylko sterownik jest PGlite zamiast Neon HTTP.
 */
export function testDb(): TestDb {
	if (!db) throw new Error("testDb(): database not created. Call setupTestDb() in the test file.");
	return db;
}

async function createDb(): Promise<TestDb> {
	if (db) return db;
	client = new PGlite();
	const created = drizzle(client);
	const pushed = await pushSchema(schema, created);
	await pushed.apply();
	db = created;
	return created;
}

/** Wstawia jeden wiersz bezpośrednio (nie przez kod domeny) i zwraca zapisany kształt. */
export async function seedRow<T extends PgTable>(
	table: T,
	row: InferInsertModel<T>,
): Promise<InferSelectModel<T>> {
	// Generyczny `T extends PgTable` nie trafia w mapowany typ `values()` drizzle'a.
	const inserted = (
		await testDb()
			.insert(table)
			.values(row as never)
			.returning()
	)[0] as InferSelectModel<T> | undefined;
	if (!inserted) throw new Error(`seedRow(${getTableName(table)}): insert returned no rows`);
	return inserted;
}

export interface SeedUser {
	id?: string;
	name?: string;
	role?: Role;
	tokenHash?: string;
	deletedAt?: Date | null;
	createdAt?: Date;
}

export async function seedUser(overrides: SeedUser = {}): Promise<UserRow> {
	return seedRow(users, {
		id: crypto.randomUUID(),
		name: "Tomek",
		role: "member",
		tokenHash: crypto.randomUUID(),
		...overrides,
	});
}

export interface SeedPost {
	id?: string;
	/** Brak = nowy użytkownik-sprawca (id wraca w `authorId`). */
	authorId?: string;
	description?: string | null;
	createdAt?: Date;
	updatedAt?: Date;
	deletedAt?: Date | null;
	cfImageIds?: string[];
	videos?: PostVideoEntry[];
	poll?: PostPollPayload | null;
	location?: PostLocationPayload | null;
}

export async function seedPost(
	input: SeedPost = {},
): Promise<{ post: PostRow; images: PostImageRow[]; authorId: string }> {
	const { cfImageIds = [], ...postInput } = input;
	const authorId = input.authorId ?? (await seedUser()).id;
	const post = await seedRow(posts, { id: crypto.randomUUID(), authorId, ...postInput });
	const images =
		cfImageIds.length === 0
			? []
			: await testDb()
					.insert(postImages)
					.values(
						cfImageIds.map((cfImageId, displayOrder) => ({
							id: crypto.randomUUID(),
							postId: post.id,
							cfImageId,
							displayOrder,
						})),
					)
					.returning();
	return { post, images, authorId };
}
