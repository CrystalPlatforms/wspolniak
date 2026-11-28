// SPDX-License-Identifier: AGPL-3.0-or-later
import { loginWithShareCode, verifyShareCode } from "./share";

const mockFetch = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", mockFetch);

const TOO_MANY_ATTEMPTS = "Zbyt wiele prób — odczekaj chwilę i spróbuj ponownie";
const INVALID_CODE = "Nieprawidłowy kod dostępu";
const LOGIN_FAILED = "Logowanie nie powiodło się";

function jsonResponse(payload: unknown, status: number): Response {
	return new Response(JSON.stringify(payload), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

function respond(payload: unknown, status: number) {
	mockFetch.mockResolvedValue(jsonResponse(payload, status));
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

describe("verifyShareCode", () => {
	it("POSTs the code and returns the member list", async () => {
		respond({ isAdmin: false, members: [{ id: "u2", name: "Kasia" }] }, 200);

		await expect(verifyShareCode("4827")).resolves.toEqual({
			isAdmin: false,
			members: [{ id: "u2", name: "Kasia" }],
		});
		expect(mockFetch).toHaveBeenCalledWith(
			"/api/share/verify",
			expect.objectContaining({ method: "POST", body: JSON.stringify({ code: "4827" }) }),
		);
	});

	it.each([
		[429, TOO_MANY_ATTEMPTS],
		[401, INVALID_CODE],
		[500, INVALID_CODE],
	])("maps HTTP %i to the Polish message", async (status, message) => {
		respond({ error: "whatever the server says" }, status);

		await expect(failure(verifyShareCode("9999"))).resolves.toBe(message);
	});

	it("lets a network failure through untouched", async () => {
		mockFetch.mockRejectedValue(new TypeError("Failed to fetch"));

		await expect(failure(verifyShareCode("9999"))).resolves.toBe("Failed to fetch");
	});
});

describe("loginWithShareCode", () => {
	it("POSTs code and memberId and returns the redirect", async () => {
		respond({ redirectUrl: "/app/u/token" }, 200);

		await expect(loginWithShareCode("4827", "u2")).resolves.toEqual({
			redirectUrl: "/app/u/token",
		});
		expect(mockFetch).toHaveBeenCalledWith(
			"/api/share/login",
			expect.objectContaining({
				method: "POST",
				body: JSON.stringify({ code: "4827", memberId: "u2" }),
			}),
		);
	});

	it.each([
		[429, TOO_MANY_ATTEMPTS],
		[401, INVALID_CODE],
		[403, LOGIN_FAILED],
		[404, LOGIN_FAILED],
	])("maps HTTP %i to the Polish message", async (status, message) => {
		respond({ error: "Invalid code" }, status);

		await expect(failure(loginWithShareCode("4827", "u2"))).resolves.toBe(message);
	});
});
