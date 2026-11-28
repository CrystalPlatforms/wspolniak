// SPDX-License-Identifier: AGPL-3.0-or-later
// CLI script to regenerate admin magic link
// Usage: pnpm admin:dev:regenerate (uses .dev.vars)
//        pnpm admin:production:regenerate (uses .production.vars)

import { magicLinkPath } from "../src/db/identity/magic-link";
import { getActiveAdmin, regenerateMemberToken } from "../src/db/identity/queries";
import { initDatabaseFromEnv } from "../src/db/setup";

const { DATABASE_HOST, DATABASE_USERNAME, DATABASE_PASSWORD } = process.env;

if (!DATABASE_HOST || !DATABASE_USERNAME || !DATABASE_PASSWORD) {
	console.error("Missing DATABASE_HOST, DATABASE_USERNAME, or DATABASE_PASSWORD");
	process.exit(1);
}

initDatabaseFromEnv(process.env);

const admin = await getActiveAdmin();

if (!admin) {
	console.error("No active admin found in database");
	process.exit(1);
}

const { plaintextToken } = await regenerateMemberToken(admin.id);

console.log("");
console.log(`Admin: ${admin.name} (${admin.id})`);
console.log("");
console.log("New magic link:");
console.log(`  ${magicLinkPath(plaintextToken)}`);
console.log("");
console.log("Open this URL on your domain to log in.");
console.log("The previous magic link is now invalid.");
