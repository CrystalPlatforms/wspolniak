// SPDX-License-Identifier: AGPL-3.0-or-later
import type { SessionPayload } from "@/db/identity/session";

vi.mock("@/db/identity/queries", () => ({ resolveSessionUser: vi.fn() }));
vi.mock("@/db/identity/session", () => ({ SESSION_COOKIE_NAME: "session" }));
vi.mock("@tanstack/react-start/server", () => ({ getCookie: vi.fn(), getRequest: vi.fn() }));

import { getCookie, getRequest } from "@tanstack/react-start/server";
import { resolveSessionUser } from "@/db/identity/queries";
import { getSessionUser } from "./session";

const mockGetCookie = vi.mocked(getCookie);
const mockGetRequest = vi.mocked(getRequest);
const mockResolve = vi.mocked(resolveSessionUser);

describe("getSessionUser", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockGetRequest.mockReturnValue(
			new Request("https://wspolniak.test/app", {
				headers: { "User-Agent": "Mozilla/5.0 (Macintosh) Chrome/131 Safari/537.36" },
			}),
		);
	});

	it("resolves the session cookie with the given secret", async () => {
		const payload: SessionPayload = { userId: "u1", name: "Tomek", role: "admin" };
		mockGetCookie.mockReturnValue("valid-jwt");
		mockResolve.mockResolvedValue(payload);

		expect(await getSessionUser("test-secret")).toEqual(payload);
		expect(mockGetCookie).toHaveBeenCalledWith("session");
		expect(mockResolve).toHaveBeenCalledWith(
			"valid-jwt",
			"test-secret",
			"Mozilla/5.0 (Macintosh) Chrome/131 Safari/537.36",
		);
	});

	it("passes an absent cookie through as undefined", async () => {
		mockGetCookie.mockReturnValue(undefined);
		mockResolve.mockResolvedValue(null);

		expect(await getSessionUser("test-secret")).toBeNull();
		expect(mockResolve).toHaveBeenCalledWith(
			undefined,
			"test-secret",
			"Mozilla/5.0 (Macintosh) Chrome/131 Safari/537.36",
		);
	});
});
