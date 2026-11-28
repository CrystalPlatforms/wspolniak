// SPDX-License-Identifier: AGPL-3.0-or-later
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

let db: ReturnType<typeof drizzle>;

interface DbConfig {
	host: string;
	username: string;
	password: string;
}

export function initDatabase(config: DbConfig) {
	if (db) return db;
	const connectionString = `postgres://${config.username}:${config.password}@${config.host}`;
	db = drizzle(neon(connectionString));
	return db;
}

/** Kształt wspólny dla `Env` Workera i `process.env` skryptów (DATABASE_*). */
interface DbEnv {
	DATABASE_HOST: string;
	DATABASE_USERNAME: string;
	DATABASE_PASSWORD: string;
}

export function initDatabaseFromEnv(env: DbEnv) {
	return initDatabase({
		host: env.DATABASE_HOST,
		username: env.DATABASE_USERNAME,
		password: env.DATABASE_PASSWORD,
	});
}

export function getDb() {
	if (!db) throw new Error("Database not initialized. Call initDatabase() first.");
	return db;
}
