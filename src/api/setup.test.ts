// SPDX-License-Identifier: AGPL-3.0-or-later
import { SetupAlreadyCompletedError, setupInstance } from "./setup";

const mockFetch = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", mockFetch);

const input = { familyName: "Kowalscy", adminName: "Tomek" };

beforeEach(() => {
	mockFetch.mockReset();
});

describe("setupInstance", () => {
	it("POSTs the form and returns the admin's magic link", async () => {
		mockFetch.mockResolvedValue(
			new Response(JSON.stringify({ magicLink: "https://wspolniak.com/app/u/abc" }), {
				status: 200,
				headers: { "Content-Type": "application/json" },
			}),
		);

		await expect(setupInstance(input)).resolves.toEqual({
			magicLink: "https://wspolniak.com/app/u/abc",
		});
		expect(mockFetch).toHaveBeenCalledWith(
			"/api/setup",
			expect.objectContaining({ method: "POST", body: JSON.stringify(input) }),
		);
	});

	it("404 means the instance is already configured", async () => {
		mockFetch.mockResolvedValue(new Response(null, { status: 404 }));

		const error = await setupInstance(input).catch((e: unknown) => e);

		expect(error).toBeInstanceOf(SetupAlreadyCompletedError);
		expect(error).toMatchObject({ message: "Instancja już skonfigurowana" });
	});

	it("any other server failure becomes the Polish fallback message", async () => {
		mockFetch.mockResolvedValue(
			new Response(JSON.stringify({ error: "Validation failed" }), {
				status: 400,
				headers: { "Content-Type": "application/json" },
			}),
		);

		await expect(setupInstance(input)).rejects.toThrow("Nie udało się skonfigurować instancji");
	});

	it("lets a network failure through untouched", async () => {
		mockFetch.mockRejectedValue(new TypeError("Failed to fetch"));

		await expect(setupInstance(input)).rejects.toThrow("Failed to fetch");
	});
});
