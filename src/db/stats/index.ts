// SPDX-License-Identifier: AGPL-3.0-or-later
// Deep module: publiczny interfejs to getStatsSummary + getLeaderboard + typy.
// Pojedyncze metryki (getDailyActiveUsers itd.) są internal — nie eksportujemy.
export type { LeaderboardCategory } from "./categories";
export {
	getLeaderboard,
	getStatsSummary,
	type LeaderboardEntry,
	type StatsSummary,
} from "./queries";
