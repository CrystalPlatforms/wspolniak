// SPDX-License-Identifier: AGPL-3.0-or-later
import { ApiError, api, apiErrorFromResponse, apiErrorMessage, apiRequest } from "./client";

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

const json = (status: number, body: unknown) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});

beforeEach(() => {
	mockFetch.mockReset();
});

describe("api JSON methods", () => {
	it("GET returns the parsed body and sends only the method", async () => {
		mockFetch.mockResolvedValue(json(200, { data: { id: "p1" } }));

		await expect(api.get<{ data: { id: string } }>("/api/app/posts/p1")).resolves.toEqual({
			data: { id: "p1" },
		});
		expect(mockFetch).toHaveBeenCalledWith("/api/app/posts/p1", { method: "GET" });
	});

	it("POST serialises the body and declares JSON", async () => {
		mockFetch.mockResolvedValue(json(201, { data: { saved: true } }));

		await api.post("/api/app/bookmarks", { postId: "p1" });

		expect(mockFetch).toHaveBeenCalledWith("/api/app/bookmarks", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ postId: "p1" }),
		});
	});

	it.each(["patch", "put", "delete"] as const)("%s uses its HTTP verb", async (method) => {
		mockFetch.mockResolvedValue(json(200, { data: {} }));

		await api[method]("/x");

		expect(mockFetch).toHaveBeenCalledWith(
			"/x",
			expect.objectContaining({ method: method.toUpperCase() }),
		);
	});
});

describe("api errors", () => {
	it("non-OK response becomes ApiError with the server's message, status and details", async () => {
		mockFetch.mockResolvedValue(
			json(422, {
				error: "Nie można odpowiedzieć na odpowiedź",
				details: { code: "reply_on_reply" },
			}),
		);

		const error = await api.post("/x").catch((e: unknown) => e);

		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({
			status: 422,
			message: "Nie można odpowiedzieć na odpowiedź",
			details: { code: "reply_on_reply" },
		});
	});

	it("non-JSON error body still yields an ApiError with a fallback message", async () => {
		mockFetch.mockResolvedValue(new Response("Internal Server Error", { status: 500 }));

		const error = await api.get("/x").catch((e: unknown) => e);

		expect(error).toMatchObject({ status: 500, message: "Błąd serwera (500)" });
	});

	it("network failure propagates as the original error", async () => {
		mockFetch.mockRejectedValue(new TypeError("Failed to fetch"));

		await expect(api.get("/x")).rejects.toThrow("Failed to fetch");
	});
});

describe("apiErrorFromResponse", () => {
	it("maps an error body to ApiError with status, server message and details", async () => {
		const error = await apiErrorFromResponse(
			json(400, {
				error: "Validation failed",
				details: { fieldErrors: { description: ["Too big"] } },
			}),
		);

		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({
			status: 400,
			message: "Validation failed",
			details: { fieldErrors: { description: ["Too big"] } },
		});
	});

	it("a body without an error string yields the generic message with the status", async () => {
		await expect(
			apiErrorFromResponse(new Response("<html>502</html>", { status: 502 })),
		).resolves.toMatchObject({ status: 502, message: "Błąd serwera (502)", details: undefined });
	});
});

describe("apiRequest", () => {
	it("passes a custom init through untouched (FormData upload)", async () => {
		mockFetch.mockResolvedValue(json(201, { data: { key: "k" } }));
		const formData = new FormData();

		await apiRequest<{ data: { key: string } }>("/api/app/post-files", {
			method: "POST",
			body: formData,
		});

		expect(mockFetch).toHaveBeenCalledWith("/api/app/post-files", {
			method: "POST",
			body: formData,
		});
	});
});

describe("apiErrorMessage", () => {
	const messages = { forbidden: "Brak uprawnień", fallback: "Nie udało się" };

	it("uses the forbidden message for 403", () => {
		expect(apiErrorMessage(new ApiError(403, "Forbidden"), messages)).toBe("Brak uprawnień");
	});

	it.each([
		new ApiError(500, "boom"),
		new TypeError("Failed to fetch"),
		undefined,
	])("falls back for anything else (%s)", (error) => {
		expect(apiErrorMessage(error, messages)).toBe("Nie udało się");
	});
});
