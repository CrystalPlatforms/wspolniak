// SPDX-License-Identifier: AGPL-3.0-or-later

import { listMembersForMentions } from "@/db/identity/queries";
import { getLeaderboard, type LeaderboardCategory } from "@/db/stats";
import { createAuthedApi } from "@/hono/factory";

const appEndpoint = createAuthedApi();

appEndpoint.get("/users", async (c) => {
	const members = await listMembersForMentions(c.req.query("q"));
	return c.json({ data: members });
});

const LEADERBOARD_CATEGORIES: readonly LeaderboardCategory[] = [
	"posts",
	"comments",
	"photos",
	"reactions",
	"mentions-received",
	"mentions-made",
];

// Publiczny ranking dla wszystkich zalogowanych — jedna odpowiedź ze wszystkimi
// 6 kategoriami (1 fetch). limit domyślnie 3, max 20 (obrona przed nadużyciem).
appEndpoint.get("/stats/leaderboard", async (c) => {
	const parsed = Number(c.req.query("limit"));
	const limit = Number.isFinite(parsed) && parsed > 0 && parsed <= 20 ? Math.floor(parsed) : 3;
	const entries = await Promise.all(
		LEADERBOARD_CATEGORIES.map(
			async (category) => [category, await getLeaderboard(category, limit)] as const,
		),
	);
	return c.json({ data: Object.fromEntries(entries) });
});

export default appEndpoint;
