// SPDX-License-Identifier: AGPL-3.0-or-later
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { getTableName, is } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/** Domeny z plikiem `<domena>/table.ts` — każda ich tabela musi trafić do beczki `./schema`. */
function domainsWithTables(): string[] {
	return readdirSync(join(import.meta.dirname), { recursive: true, encoding: "utf8" })
		.filter((entry) => entry.endsWith("/table.ts") && entry.split("/").length === 2)
		.map((entry) => entry.split("/")[0] ?? "")
		.sort();
}

async function tablesDefinedInDomainFiles(): Promise<string[]> {
	const names: string[] = [];
	for (const domain of domainsWithTables()) {
		const module = (await import(`@/db/${domain}/table.ts`)) as Record<string, unknown>;
		for (const value of Object.values(module)) {
			if (is(value, PgTable)) names.push(getTableName(value));
		}
	}
	return names.sort();
}

function tablesInBarrel(): string[] {
	return Object.values(schema)
		.filter((value) => is(value, PgTable))
		.map(getTableName)
		.sort();
}

describe("db/schema barrel", () => {
	it("exports every table defined in a domain table.ts — drizzle-kit generates migrations from it", async () => {
		expect(domainsWithTables().length).toBeGreaterThan(0);
		expect(tablesInBarrel()).toEqual(await tablesDefinedInDomainFiles());
	});
});
