// SPDX-License-Identifier: AGPL-3.0-or-later
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

let db: ReturnType<typeof drizzle>;

/** Kształt wspólny dla `Env` Workera i `process.env` skryptów (DATABASE_*). */
interface DbEnv {
	DATABASE_HOST: string;
	DATABASE_USERNAME: string;
	DATABASE_PASSWORD: string;
}

/** Inicjalizuje singleton bazy (idempotentne) — woła się na początku każdego requestu/cronu. */
export function initDatabaseFromEnv(env: DbEnv) {
	if (db) return db;
	const connectionString = `postgres://${env.DATABASE_USERNAME}:${env.DATABASE_PASSWORD}@${env.DATABASE_HOST}`;
	db = drizzle(neon(connectionString));
	return db;
}

export function getDb() {
	if (!db) throw new Error("Database not initialized. Call initDatabaseFromEnv() first.");
	return db;
}
