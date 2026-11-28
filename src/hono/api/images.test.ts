// SPDX-License-Identifier: AGPL-3.0-or-later
import { Hono } from "hono";
import { createDirectUploadUrlBatch } from "@/images/cloudflare";
import { mockSessionUser, SESSION_COOKIE } from "@/test/api-session";
import imagesEndpoint from "./images";

vi.mock("@/db/identity/queries", () => ({
	resolveSessionUser: vi.fn(),
}));

vi.mock("@/images/client", () => ({
	getImageUrl: vi.fn(
		(cfg: { cfImageId: string }) => `https://imagedelivery.test/${cfg.cfImageId}/public`,
	),
}));

vi.mock("@/images/cloudflare", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/images/cloudflare")>();
	return { ...actual, createDirectUploadUrlBatch: vi.fn() };
});

const mockCreateUploadBatch = vi.mocked(createDirectUploadUrlBatch);

const env = {
	SESSION_SECRET: "secret",
	CLOUDFLARE_ACCOUNT_ID: "acc-1",
	CLOUDFLARE_IMAGES_API_TOKEN: "token-1",
	CLOUDFLARE_IMAGES_ACCOUNT_HASH: "hash-1",
};

const credentials = { accountId: "acc-1", apiToken: "token-1" };

function createApi() {
	const api = new Hono<{
		Bindings: {
			SESSION_SECRET: string;
			CLOUDFLARE_ACCOUNT_ID: string;
			CLOUDFLARE_IMAGES_API_TOKEN: string;
			CLOUDFLARE_IMAGES_ACCOUNT_HASH: string;
		};
	}>().basePath("/api/app");
	api.route("/images", imagesEndpoint);
	return api;
}

function authMember() {
	mockSessionUser({ userId: "u1", name: "Tomek", role: "member" });
}

function postCount(payload: unknown, body?: string) {
	return createApi().request(
		"/api/app/images/upload-urls",
		{
			method: "POST",
			headers: { Cookie: SESSION_COOKIE, "Content-Type": "application/json" },
			body: body ?? JSON.stringify(payload),
		},
		env,
	);
}

describe("POST /api/app/images/upload-urls (batch)", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("returns N upload pairs for authenticated user and calls batch with count", async () => {
		authMember();
		mockCreateUploadBatch.mockResolvedValue([
			{ cfImageId: "cf-1", uploadURL: "https://upload/cf-1" },
			{ cfImageId: "cf-2", uploadURL: "https://upload/cf-2" },
		]);

		const res = await postCount({ count: 2 });

		expect(res.status).toBe(200);
		expect(mockCreateUploadBatch).toHaveBeenCalledWith(credentials, 2);
		const body = (await res.json()) as {
			data: { cfImageId: string; uploadURL: string }[];
		};
		expect(body.data).toEqual([
			{ cfImageId: "cf-1", uploadURL: "https://upload/cf-1" },
			{ cfImageId: "cf-2", uploadURL: "https://upload/cf-2" },
		]);
	});

	it("returns empty data array for count 0", async () => {
		authMember();
		mockCreateUploadBatch.mockResolvedValue([]);

		const res = await postCount({ count: 0 });

		expect(res.status).toBe(200);
		expect(mockCreateUploadBatch).toHaveBeenCalledWith(credentials, 0);
		const body = (await res.json()) as { data: unknown[] };
		expect(body.data).toEqual([]);
	});

	const invalidBodies: [string, unknown, string?][] = [
		["negative count", { count: -1 }],
		["missing count", {}],
		["non-integer count", { count: 1.5 }],
		["malformed JSON", undefined, "{not json"],
	];

	it.each(
		invalidBodies,
	)("returns 400 { error: 'Invalid count' } for %s", async (_label, payload, body) => {
		authMember();

		const res = await postCount(payload, body);

		expect(res.status).toBe(400);
		expect(await res.json()).toEqual({ error: "Invalid count" });
		expect(mockCreateUploadBatch).not.toHaveBeenCalled();
	});

	it("returns 401 without session", async () => {
		mockSessionUser(null);

		const res = await postCount({ count: 2 });

		expect(res.status).toBe(401);
	});

	it("POST /upload-url (single) no longer exists", async () => {
		authMember();

		const res = await createApi().request(
			"/api/app/images/upload-url",
			{ method: "POST", headers: { Cookie: SESSION_COOKIE } },
			env,
		);

		expect(res.status).toBe(404);
	});
});

describe("GET /api/app/images/:cfImageId/download (#225)", () => {
	function stubUpstream(body: string, init?: ResponseInit) {
		const upstream = new Response(body, init ?? { headers: { "content-type": "image/jpeg" } });
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(upstream));
	}

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("streamuje zdjęcie z nagłówkiem attachment i nazwą z query", async () => {
		authMember();
		stubUpstream("BYTES");
		const api = createApi();
		const res = await api.request(
			"/api/app/images/cf-9/download?name=wakacje.jpg",
			{ headers: { Cookie: SESSION_COOKIE } },
			env,
		);

		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toBe("image/jpeg");
		expect(res.headers.get("content-disposition")).toContain('attachment; filename="wakacje.jpg"');
		expect(await res.text()).toBe("BYTES");
		const fetchMock = vi.mocked(globalThis.fetch);
		expect(String(fetchMock.mock.calls[0]?.[0])).toBe("https://imagedelivery.test/cf-9/public");
	});

	it("returns 401 without session", async () => {
		mockSessionUser(null);
		const api = createApi();
		const res = await api.request("/api/app/images/cf-9/download", {}, env);

		expect(res.status).toBe(401);
	});

	it("zwraca 404 gdy Cloudflare nie zna zdjęcia", async () => {
		authMember();
		stubUpstream("nope", { status: 404 });
		const api = createApi();
		const res = await api.request(
			"/api/app/images/missing/download",
			{ headers: { Cookie: SESSION_COOKIE } },
			env,
		);

		expect(res.status).toBe(404);
	});

	it("zwraca 502 gdy Cloudflare odpada innym błędem", async () => {
		authMember();
		stubUpstream("boom", { status: 500 });
		const api = createApi();
		const res = await api.request(
			"/api/app/images/cf-9/download",
			{ headers: { Cookie: SESSION_COOKIE } },
			env,
		);

		expect(res.status).toBe(502);
	});

	it("sanityzuje nazwę z query (cudzysłowy i znaki kontrolne nie wchodzą do nagłówka)", async () => {
		authMember();
		stubUpstream("BYTES");
		const api = createApi();
		const res = await api.request(
			`/api/app/images/cf-9/download?name=${encodeURIComponent('w"ak\r\nacje.jpg')}`,
			{ headers: { Cookie: SESSION_COOKIE } },
			env,
		);

		expect(res.status).toBe(200);
		const disposition = res.headers.get("content-disposition") ?? "";
		// część ASCII po sanityzacji: " → _, CR/LF → _
		expect(disposition).toContain('filename="w_ak__acje.jpg"');
		expect(disposition).not.toContain("\r");
		expect(disposition).not.toContain("\n");
		// filename* = zakodowana oryginalna nazwa (procentowo, więc bezpieczna)
		expect(disposition).toContain("filename*=UTF-8''");
	});
});
