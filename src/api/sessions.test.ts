// SPDX-License-Identifier: AGPL-3.0-or-later
import {
	fetchMemberSessions,
	fetchSessions,
	revokeAllMemberSessions,
	revokeMemberSession,
	revokeSession,
} from "./sessions";

const mockFetch = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", mockFetch);

function jsonResponse(payload: unknown): Response {
	return new Response(JSON.stringify(payload), { status: 200 });
}

beforeEach(() => {
	mockFetch.mockReset();
});

describe("sessions client", () => {
	it("fetches the member's sessions", async () => {
		const data = [{ id: "s1", deviceLabel: "Mac · Chrome", lastActiveAt: "", current: true }];
		mockFetch.mockResolvedValue(jsonResponse({ data }));

		await expect(fetchSessions()).resolves.toEqual(data);
		expect(mockFetch).toHaveBeenCalledWith(
			"/api/app/sessions",
			expect.objectContaining({ method: "GET" }),
		);
	});

	it("revokes one own session with DELETE", async () => {
		mockFetch.mockResolvedValue(jsonResponse({ data: { id: "s1" } }));

		await revokeSession("s1");
		expect(mockFetch).toHaveBeenCalledWith(
			"/api/app/sessions/s1",
			expect.objectContaining({ method: "DELETE" }),
		);
	});

	it("fetches a member's sessions for the admin", async () => {
		mockFetch.mockResolvedValue(jsonResponse({ data: [] }));

		await expect(fetchMemberSessions("m1")).resolves.toEqual([]);
		expect(mockFetch).toHaveBeenCalledWith(
			"/api/admin/members/m1/sessions",
			expect.objectContaining({ method: "GET" }),
		);
	});

	it("revokes one member session and all of them (count back)", async () => {
		mockFetch.mockResolvedValue(jsonResponse({ data: { id: "s1" } }));
		await revokeMemberSession("m1", "s1");
		expect(mockFetch).toHaveBeenCalledWith(
			"/api/admin/members/m1/sessions/s1",
			expect.objectContaining({ method: "DELETE" }),
		);

		mockFetch.mockResolvedValue(jsonResponse({ data: { revoked: 3 } }));
		await expect(revokeAllMemberSessions("m1")).resolves.toBe(3);
		expect(mockFetch).toHaveBeenCalledWith(
			"/api/admin/members/m1/sessions/revoke-all",
			expect.objectContaining({ method: "POST" }),
		);
	});
});
