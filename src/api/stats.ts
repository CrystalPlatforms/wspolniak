// SPDX-License-Identifier: AGPL-3.0-or-later
import { api } from "@/api/client";
import type { LeaderboardEntry, StatsSummary } from "@/db/stats";
import type { LeaderboardCategory } from "@/db/stats/categories";

export const statsKeys = {
	leaderboard: ["stats", "leaderboard"] as const,
	adminSummary: ["admin", "stats"] as const,
};

export type Leaderboards = Record<LeaderboardCategory, LeaderboardEntry[]>;

const LEADERBOARD_URL = "/api/app/stats/leaderboard";
const ADMIN_STATS_URL = "/api/admin/stats";

/** `limit` pomijamy — długość rankingu ustala domyślna wartość serwera. */
export async function fetchLeaderboards(): Promise<Leaderboards> {
	const json = await api.get<{ data: Leaderboards }>(LEADERBOARD_URL);
	return json.data;
}

export async function fetchAdminStats(): Promise<StatsSummary> {
	const json = await api.get<{ data: StatsSummary }>(ADMIN_STATS_URL);
	return json.data;
}
