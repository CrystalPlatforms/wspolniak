// SPDX-License-Identifier: AGPL-3.0-or-later
import { fetchAdminStats, fetchLeaderboards, statsKeys } from "./stats";

const mockFetch = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", mockFetch);

function jsonResponse(payload: unknown): Response {
	return new Response(JSON.stringify(payload), { status: 200 });
}

beforeEach(() => {
	mockFetch.mockReset();
});

describe("stats client", () => {
	it("fetches every leaderboard with the server's default limit (no ?limit in the URL)", async () => {
		const entries = [{ name: "Tomek", count: 9 }];
		mockFetch.mockResolvedValue(jsonResponse({ data: { posts: entries, comments: [] } }));

		await expect(fetchLeaderboards()).resolves.toEqual(
			{ data: { posts: entries, comments: [] } }.data,
		);
		expect(mockFetch).toHaveBeenCalledWith(
			"/api/app/stats/leaderboard",
			expect.objectContaining({ method: "GET" }),
		);
	});

	it("unwraps the admin summary", async () => {
		const summary = {
			dau: 3,
			wau: 5,
			photosLast7Days: 1,
			pushDeliveryLast7Days: { attempts: 2, successes: 2, rate: 1 },
			totalPosts: 10,
			totalComments: 2,
			totalPhotos: 4,
			totalReactions: 1,
			totalMentions: 0,
			windowStart: "",
			windowEnd: "",
		};
		mockFetch.mockResolvedValue(jsonResponse({ data: summary }));

		await expect(fetchAdminStats()).resolves.toEqual(summary);
		expect(mockFetch).toHaveBeenCalledWith(
			"/api/admin/stats",
			expect.objectContaining({ method: "GET" }),
		);
	});

	it("keeps the cache keys the UI invalidates by", () => {
		expect(statsKeys.leaderboard).toEqual(["stats", "leaderboard"]);
		expect(statsKeys.adminSummary).toEqual(["admin", "stats"]);
	});
});
