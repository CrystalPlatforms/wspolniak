// SPDX-License-Identifier: AGPL-3.0-or-later
import type { SessionPayload } from "@/db/identity/session";

vi.mock("@/db/identity/queries", () => ({ resolveSessionUser: vi.fn() }));
vi.mock("@/db/identity/session", () => ({ SESSION_COOKIE_NAME: "session" }));
vi.mock("@tanstack/react-start/server", () => ({ getCookie: vi.fn() }));

import { getCookie } from "@tanstack/react-start/server";
import { resolveSessionUser } from "@/db/identity/queries";
import { getSessionUser } from "./session";

const mockGetCookie = vi.mocked(getCookie);
const mockResolve = vi.mocked(resolveSessionUser);

describe("getSessionUser", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("resolves the session cookie with the given secret", async () => {
		const payload: SessionPayload = { userId: "u1", name: "Tomek", role: "admin" };
		mockGetCookie.mockReturnValue("valid-jwt");
		mockResolve.mockResolvedValue(payload);

		expect(await getSessionUser("test-secret")).toEqual(payload);
		expect(mockGetCookie).toHaveBeenCalledWith("session");
		expect(mockResolve).toHaveBeenCalledWith("valid-jwt", "test-secret");
	});

	it("passes an absent cookie through as undefined", async () => {
		mockGetCookie.mockReturnValue(undefined);
		mockResolve.mockResolvedValue(null);

		expect(await getSessionUser("test-secret")).toBeNull();
		expect(mockResolve).toHaveBeenCalledWith(undefined, "test-secret");
	});
});
