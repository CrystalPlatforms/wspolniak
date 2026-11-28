// SPDX-License-Identifier: AGPL-3.0-or-later
import { sql } from "drizzle-orm";
import { getDb } from "@/db/setup";

export type DatabaseStatus = "connected" | "disconnected";

export async function checkDatabase(): Promise<DatabaseStatus> {
	try {
		const db = getDb();
		await db.execute(sql`SELECT 1`);
		return "connected";
	} catch {
		return "disconnected";
	}
}
