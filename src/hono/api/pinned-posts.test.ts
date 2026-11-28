// SPDX-License-Identifier: AGPL-3.0-or-later
import { Hono } from "hono";

vi.mock("@/db/identity/queries", () => ({
	resolveSessionUser: vi.fn(),
}));

vi.mock("@/db/posts/queries", () => ({
	getPostById: vi.fn(),
}));

vi.mock("@/db/pinned-posts", () => ({
	pinPost: vi.fn(),
	unpinPost: vi.fn(),
}));

import { AppError } from "@/core/errors";
import { pinPost, unpinPost } from "@/db/pinned-posts";
import { getPostById } from "@/db/posts/queries";
import { mockSessionUser, SESSION_COOKIE } from "@/test/api-session";
import pinnedPostsEndpoint from "./pinned-posts";

const mockGetPost = vi.mocked(getPostById);
const mockPinPost = vi.mocked(pinPost);
const mockUnpinPost = vi.mocked(unpinPost);

function createApi() {
	const api = new Hono<{ Bindings: { SESSION_SECRET: string } }>().basePath("/api/app");
	api.route("/posts", pinnedPostsEndpoint);
	return api;
}

const env = { SESSION_SECRET: "secret" };

function authedRequest(init?: RequestInit) {
	return { ...init, headers: { Cookie: SESSION_COOKIE, ...init?.headers } };
}

const ADMIN = { userId: "admin-1", name: "admin", role: "admin" as const };
const MEMBER = { userId: "member-1", name: "member", role: "member" as const };

const stubPost = {
	id: "post-1",
	authorId: "u-other",
	description: null,
	createdAt: new Date(),
	updatedAt: new Date(),
	author: { id: "u-other", name: "Kasia" },
	images: [],
	videos: [],
	poll: null,
	location: null,
};

describe("POST /api/app/posts/:id/pin", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("pins a post as admin (200) and calls pinPost", async () => {
		mockSessionUser(ADMIN);
		mockGetPost.mockResolvedValue(stubPost);
		mockPinPost.mockResolvedValue({ id: "pin-1", postId: "post-1", pinnedAt: new Date() });

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/post-1/pin",
			authedRequest({ method: "POST" }),
			env,
		);

		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: { id: string; pinned: boolean } };
		expect(body.data).toEqual({ id: "post-1", pinned: true });
		expect(mockPinPost).toHaveBeenCalledWith("post-1");
	});

	it("denies a non-admin member (403) and does not pin", async () => {
		mockSessionUser(MEMBER);
		mockGetPost.mockResolvedValue(stubPost);

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/post-1/pin",
			authedRequest({ method: "POST" }),
			env,
		);

		expect(res.status).toBe(403);
		const body = (await res.json()) as { error: string };
		expect(body.error).toBe("Forbidden");
		expect(mockPinPost).not.toHaveBeenCalled();
	});

	it("returns 404 without pinning when the post does not exist", async () => {
		mockSessionUser(ADMIN);
		mockGetPost.mockResolvedValue(null);

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/ghost/pin",
			authedRequest({ method: "POST" }),
			env,
		);

		expect(res.status).toBe(404);
		expect(mockPinPost).not.toHaveBeenCalled();
	});

	// AppError rzucony przez usługę wychodzi z centralnego onError jako { error } + status.
	it("maps the domain AppError to { error } with its status (422 pinned limit)", async () => {
		mockSessionUser(ADMIN);
		mockGetPost.mockResolvedValue(stubPost);
		mockPinPost.mockRejectedValue(new AppError("Osiągnięto limit przypiętych postów (3)", 422));

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/post-1/pin",
			authedRequest({ method: "POST" }),
			env,
		);

		expect(res.status).toBe(422);
		expect(await res.json()).toEqual({ error: "Osiągnięto limit przypiętych postów (3)" });
	});

	it("returns 401 without session", async () => {
		mockSessionUser(null);
		const api = createApi();
		const res = await api.request("/api/app/posts/post-1/pin", { method: "POST" }, env);

		expect(res.status).toBe(401);
	});
});

describe("DELETE /api/app/posts/:id/pin", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("unpins a post as admin (200) and calls unpinPost", async () => {
		mockSessionUser(ADMIN);
		mockUnpinPost.mockResolvedValue({ id: "pin-1", postId: "post-1", pinnedAt: new Date() });

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/post-1/pin",
			authedRequest({ method: "DELETE" }),
			env,
		);

		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: { id: string; pinned: boolean } };
		expect(body.data).toEqual({ id: "post-1", pinned: false });
		expect(mockUnpinPost).toHaveBeenCalledWith("post-1");
	});

	it("denies a non-admin member (403) and does not unpin", async () => {
		mockSessionUser(MEMBER);

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/post-1/pin",
			authedRequest({ method: "DELETE" }),
			env,
		);

		expect(res.status).toBe(403);
		expect(mockUnpinPost).not.toHaveBeenCalled();
	});
});
