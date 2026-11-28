// SPDX-License-Identifier: AGPL-3.0-or-later
import { z } from "zod";
import { AppError } from "@/core/errors";
import { createHono } from "@/hono/factory";
import { forbidden, orNotFound, parseJson } from "./http";

const schema = z.object({ name: z.string().min(1) });

function jsonBody(value: unknown) {
	return { req: { json: async () => value } };
}

/** `c.req.json()` rzuca SyntaxError dla uszkodzonego JSON-a — tyle ile moduł o nim wie. */
function malformedBody() {
	return {
		req: {
			json: async () => {
				throw new SyntaxError("Unexpected token < in JSON");
			},
		},
	};
}

async function caught(promise: Promise<unknown>): Promise<AppError> {
	const error = await promise.then(
		() => null,
		(e: unknown) => e,
	);
	if (!(error instanceof AppError)) throw new Error("oczekiwano AppError");
	return error;
}

function createApi() {
	const app = createHono();
	app.post("/echo", async (c) => c.json({ data: await parseJson(c, schema) }));
	app.post("/first-issue", async (c) =>
		c.json({ data: await parseJson(c, schema, { firstIssue: true }) }),
	);
	app.post("/fixed", async (c) =>
		c.json({ data: await parseJson(c, schema, { error: "Nieprawidłowe dane" }) }),
	);
	return app;
}

const json = (value: unknown): RequestInit => ({
	method: "POST",
	headers: { "Content-Type": "application/json" },
	body: JSON.stringify(value),
});

describe("parseJson", () => {
	it("zwraca dane zwalidowane schematem", async () => {
		await expect(parseJson(jsonBody({ name: "Ala" }), schema)).resolves.toEqual({ name: "Ala" });
	});

	it("nieprawidłowe dane → AppError 400 „Validation failed” ze spłaszczonymi details", async () => {
		const error = await caught(parseJson(jsonBody({ name: "" }), schema));

		expect(error.message).toBe("Validation failed");
		expect(error.status).toBe(400);
		expect(error.details).toMatchObject({
			formErrors: [],
			fieldErrors: { name: [expect.any(String)] },
		});
	});

	it("uszkodzony JSON liczy się jak nieprawidłowe dane (400, nie 500)", async () => {
		const error = await caught(parseJson(malformedBody(), schema));

		expect(error.status).toBe(400);
		expect(error.message).toBe("Validation failed");
		expect(error.details).toMatchObject({ formErrors: [expect.any(String)], fieldErrors: {} });
	});

	it("opcja error → stały komunikat bez details", async () => {
		const error = await caught(
			parseJson(jsonBody({ name: "" }), schema, { error: "Nieprawidłowe dane" }),
		);

		expect(error.message).toBe("Nieprawidłowe dane");
		expect(error.status).toBe(400);
		expect(error.details).toBeUndefined();
	});

	it("opcja firstIssue → treść pierwszego problemu Zod jako komunikat", async () => {
		const error = await caught(parseJson(jsonBody({}), schema, { firstIssue: true }));

		const firstIssue = schema.safeParse({}).error?.issues[0]?.message;
		expect(error.message).toBe(firstIssue);
		expect(error.status).toBe(400);
		expect(error.details).toBeUndefined();
	});

	it("opcja firstIssue bez problemów w błędzie → komunikat zastępczy", async () => {
		const issueless = {
			safeParse: () => ({ success: false, error: { issues: [], flatten: () => ({}) } }),
		} as unknown as z.ZodType;

		const error = await caught(parseJson(jsonBody({}), issueless, { firstIssue: true }));

		expect(error.message).toBe("Nieprawidłowe dane");
	});

	it("przez HTTP: poprawne dane 200, nieprawidłowe 400 { error, details }, uszkodzony JSON 400", async () => {
		const api = createApi();

		const ok = await api.request("/echo", json({ name: "Ala" }));
		expect(ok.status).toBe(200);
		await expect(ok.json()).resolves.toEqual({ data: { name: "Ala" } });

		const invalid = await api.request("/echo", json({ name: "" }));
		expect(invalid.status).toBe(400);
		const invalidBody = (await invalid.json()) as { error: string; details: unknown };
		expect(invalidBody.error).toBe("Validation failed");
		expect(invalidBody.details).toMatchObject({ fieldErrors: { name: [expect.any(String)] } });

		const broken = await api.request("/echo", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: '{"name": ',
		});
		expect(broken.status).toBe(400);
		const brokenBody = (await broken.json()) as { error: string; details: unknown };
		expect(brokenBody.error).toBe("Validation failed");
		expect(brokenBody.details).toMatchObject({ formErrors: [expect.any(String)] });
	});

	it("przez HTTP: opcje error i firstIssue wychodzą jako samo { error } z ich statusem", async () => {
		const api = createApi();

		const fixed = await api.request("/fixed", json({}));
		expect(fixed.status).toBe(400);
		await expect(fixed.json()).resolves.toEqual({ error: "Nieprawidłowe dane" });

		const firstIssue = await api.request("/first-issue", json({}));
		expect(firstIssue.status).toBe(400);
		const body = (await firstIssue.json()) as { error: string };
		expect(body.error).toBe(schema.safeParse({}).error?.issues[0]?.message);
	});
});

describe("orNotFound", () => {
	it("zwraca wartość, gdy jest", async () => {
		await expect(orNotFound(42)).resolves.toBe(42);
		await expect(orNotFound("x", "Brak")).resolves.toBe("x");
	});

	it("rozwiązuje obietnicę i zwraca jej wartość", async () => {
		await expect(orNotFound(Promise.resolve({ id: "a" }))).resolves.toEqual({ id: "a" });
	});

	it.each([null, undefined])("%p → AppError 404 „Not found”", async (value) => {
		const error = await caught(orNotFound(value));

		expect(error).toBeInstanceOf(AppError);
		expect(error.status).toBe(404);
		expect(error.message).toBe("Not found");
	});

	it("obietnica bez wyniku → AppError 404", async () => {
		const error = await caught(orNotFound(Promise.resolve(null)));

		expect(error.status).toBe(404);
	});

	it("drugi argument zastępuje komunikat", async () => {
		const error = await caught(orNotFound(undefined, "Plik nie istnieje w magazynie"));

		expect(error.message).toBe("Plik nie istnieje w magazynie");
		expect(error.status).toBe(404);
	});

	it("przez HTTP: brak wyniku wychodzi jako { error } 404", async () => {
		const app = createHono();
		app.get("/maybe/:id", async (c) =>
			c.json({ data: await orNotFound(Promise.resolve<string | null>(null), "Brak albumu") }),
		);

		const res = await app.request("/maybe/7");
		expect(res.status).toBe(404);
		await expect(res.json()).resolves.toEqual({ error: "Brak albumu" });
	});
});

describe("forbidden", () => {
	it("domyślnie AppError 403 „Forbidden”", () => {
		const error = forbidden();

		expect(error).toBeInstanceOf(AppError);
		expect(error.status).toBe(403);
		expect(error.message).toBe("Forbidden");
		expect(error.details).toBeUndefined();
	});

	it("przyjmuje własny komunikat", () => {
		expect(forbidden("Tylko twórca").message).toBe("Tylko twórca");
	});

	it('przez HTTP wychodzi jako { error: "Forbidden" } z statusem 403', async () => {
		const app = createHono();
		app.post("/locked", () => {
			throw forbidden();
		});

		const res = await app.request("/locked", { method: "POST" });
		expect(res.status).toBe(403);
		await expect(res.json()).resolves.toEqual({ error: "Forbidden" });
	});
});
