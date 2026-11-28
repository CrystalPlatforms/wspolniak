// SPDX-License-Identifier: AGPL-3.0-or-later
import { createMember, regenerateMemberLink, saveShareCode } from "./admin";

const mockFetch = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", mockFetch);

function jsonResponse(payload: unknown, status = 200): Response {
	return new Response(JSON.stringify(payload), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

async function failure(promise: Promise<unknown>): Promise<string> {
	return promise.then(
		() => "resolved",
		(error: Error) => error.message,
	);
}

beforeEach(() => {
	mockFetch.mockReset();
});

describe("admin client", () => {
	it("createMember returns the new member with the first magic link", async () => {
		const created = {
			user: { id: "u2", name: "Kasia", role: "member" },
			magicLink: "https://x/app/u/t",
		};
		mockFetch.mockResolvedValue(jsonResponse({ data: created }, 201));

		await expect(createMember("Kasia")).resolves.toEqual(created);
		expect(mockFetch).toHaveBeenCalledWith(
			"/api/admin/members",
			expect.objectContaining({ method: "POST", body: JSON.stringify({ name: "Kasia" }) }),
		);
	});

	it("regenerateMemberLink returns the new link", async () => {
		mockFetch.mockResolvedValue(jsonResponse({ data: { magicLink: "https://x/app/u/new" } }));

		await expect(regenerateMemberLink("u2")).resolves.toBe("https://x/app/u/new");
		expect(mockFetch).toHaveBeenCalledWith(
			"/api/admin/members/u2/regenerate",
			expect.objectContaining({ method: "POST" }),
		);
	});

	it("regenerateMemberLink turns a server failure into the Polish fallback (403 = no admin rights)", async () => {
		mockFetch.mockResolvedValue(jsonResponse({ error: "Forbidden" }, 403));
		await expect(failure(regenerateMemberLink("u2"))).resolves.toBe("Brak uprawnień");

		mockFetch.mockResolvedValue(new Response("Internal Server Error", { status: 500 }));
		await expect(failure(regenerateMemberLink("u2"))).resolves.toBe(
			"Nie udało się wygenerować nowego linku",
		);
	});

	it("saveShareCode shows the server's validation message, or the fallback without one", async () => {
		mockFetch.mockResolvedValue(jsonResponse({ error: "Share code must be 4-20 digits" }, 400));
		await expect(failure(saveShareCode("1"))).resolves.toBe("Share code must be 4-20 digits");

		mockFetch.mockRejectedValue(new TypeError("Failed to fetch"));
		await expect(failure(saveShareCode("1"))).resolves.toBe("Nie udało się zapisać kodu");
	});
});
