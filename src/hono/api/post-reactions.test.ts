// SPDX-License-Identifier: AGPL-3.0-or-later
import { Hono } from "hono";

vi.mock("@/db/identity/queries", () => ({
	resolveSessionUser: vi.fn(),
}));

vi.mock("@/db/posts/queries", () => ({
	getPostById: vi.fn(),
}));

vi.mock("@/db/comments/queries", () => ({
	getCommentById: vi.fn(),
}));

vi.mock("@/db/post-reactions/queries", () => ({
	upsertReaction: vi.fn(),
	deleteReaction: vi.fn(),
	getReactionCounts: vi.fn(),
	getUserReaction: vi.fn(),
	getReactionsWithUsers: vi.fn(),
}));

import { getCommentById } from "@/db/comments/queries";
import {
	deleteReaction,
	getReactionCounts,
	getReactionsWithUsers,
	getUserReaction,
	upsertReaction,
} from "@/db/post-reactions/queries";
import { getPostById } from "@/db/posts/queries";
import { mockSessionUser, SESSION_COOKIE } from "@/test/api-session";
import reactionsEndpoint from "./post-reactions";

const mockGetPost = vi.mocked(getPostById);
const mockGetComment = vi.mocked(getCommentById);
const mockUpsertReaction = vi.mocked(upsertReaction);
const mockGetReactionCounts = vi.mocked(getReactionCounts);
const mockGetUserReaction = vi.mocked(getUserReaction);
const mockGetReactionsWithUsers = vi.mocked(getReactionsWithUsers);
const mockDeleteReaction = vi.mocked(deleteReaction);

function createApi() {
	const api = new Hono<{
		Bindings: { SESSION_SECRET: string };
	}>().basePath("/api/app");
	api.route("/posts", reactionsEndpoint);
	return api;
}

const env = { SESSION_SECRET: "secret" };

function authedRequest(_path: string, init?: RequestInit) {
	return {
		...init,
		headers: { Cookie: SESSION_COOKIE, ...init?.headers },
	};
}

const now = new Date();
const samplePost = {
	id: "post-1",
	authorId: "u1",
	description: "Test",
	createdAt: now,
	updatedAt: now,
	author: { id: "u1", name: "Tomek" },
	images: [],
	videos: [],
	poll: null,
	location: null,
};

const sampleReaction = {
	id: "reaction-1",
	postId: "post-1",
	commentId: null,
	userId: "u1",
	reactionType: "heart" as const,
	createdAt: now,
	updatedAt: now,
};

const sampleComment = {
	id: "comment-1",
	postId: "post-1",
	authorId: "u2",
	body: "Fajne!",
	parentId: null,
	deletedAt: null,
	createdAt: now,
	updatedAt: now,
};

/** Post i komentarz z tras komentarzowych istnieją — reakcje dotyczą istniejącego celu. */
function existingCommentTarget() {
	mockGetPost.mockResolvedValue(samplePost);
	mockGetComment.mockResolvedValue(sampleComment);
}

describe("POST /api/app/posts/:postId/reactions", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockSessionUser({ userId: "u1", name: "Tomek", role: "member" });
	});

	it("creates reaction with valid input", async () => {
		mockGetPost.mockResolvedValue(samplePost);
		mockUpsertReaction.mockResolvedValue(sampleReaction);

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/post-1/reactions",
			authedRequest("/api/app/posts/post-1/reactions", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ reactionType: "heart" }),
			}),
			env,
		);

		expect(res.status).toBe(200);
		const json = (await res.json()) as { data: { id: string } };
		expect(json.data.id).toBe("reaction-1");
		expect(mockUpsertReaction).toHaveBeenCalledWith({
			target: { kind: "post", postId: "post-1" },
			userId: "u1",
			reactionType: "heart",
		});
	});

	it("returns 401 without session", async () => {
		mockSessionUser(null);
		const api = createApi();
		const res = await api.request(
			"/api/app/posts/post-1/reactions",
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ reactionType: "heart" }),
			},
			env,
		);

		expect(res.status).toBe(401);
	});

	it("returns 404 when post does not exist", async () => {
		mockGetPost.mockResolvedValue(null);

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/non-existent/reactions",
			authedRequest("/", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ reactionType: "heart" }),
			}),
			env,
		);

		expect(res.status).toBe(404);
	});

	it("returns 400 for invalid reaction type", async () => {
		mockGetPost.mockResolvedValue(samplePost);

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/post-1/reactions",
			authedRequest("/", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ reactionType: "invalid" }),
			}),
			env,
		);

		expect(res.status).toBe(400);
	});
});

describe("GET /api/app/posts/:postId/reactions", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockSessionUser({ userId: "u1", name: "Tomek", role: "member" });
	});

	it("returns reaction counts for a post", async () => {
		mockGetPost.mockResolvedValue(samplePost);
		const counts = new Map([
			["heart" as const, 5],
			["flame" as const, 3],
		]);
		mockGetReactionCounts.mockResolvedValue(counts);

		const api = createApi();
		const res = await api.request("/api/app/posts/post-1/reactions", authedRequest("/"), env);

		expect(res.status).toBe(200);
		const json = (await res.json()) as { data: Record<string, number> };
		expect(json.data.heart).toBe(5);
		expect(json.data.flame).toBe(3);
	});

	it("returns 404 when post does not exist", async () => {
		mockGetPost.mockResolvedValue(null);

		const api = createApi();
		const res = await api.request("/api/app/posts/non-existent/reactions", authedRequest("/"), env);

		expect(res.status).toBe(404);
	});

	it("returns 401 without session", async () => {
		mockSessionUser(null);
		const api = createApi();
		const res = await api.request("/api/app/posts/post-1/reactions", {}, env);

		expect(res.status).toBe(401);
	});
});

describe("DELETE /api/app/posts/:postId/reactions", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockSessionUser({ userId: "u1", name: "Tomek", role: "member" });
	});

	it("deletes the user reaction for a post", async () => {
		mockGetPost.mockResolvedValue(samplePost);
		mockDeleteReaction.mockResolvedValue(true);

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/post-1/reactions",
			authedRequest("/api/app/posts/post-1/reactions", { method: "DELETE" }),
			env,
		);

		expect(res.status).toBe(200);
		expect(mockDeleteReaction).toHaveBeenCalledWith({ kind: "post", postId: "post-1" }, "u1");
	});

	it("is idempotent when there is nothing to delete", async () => {
		mockGetPost.mockResolvedValue(samplePost);
		mockDeleteReaction.mockResolvedValue(false);

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/post-1/reactions",
			authedRequest("/api/app/posts/post-1/reactions", { method: "DELETE" }),
			env,
		);

		expect(res.status).toBe(200);
	});

	it("returns 404 when post does not exist", async () => {
		mockGetPost.mockResolvedValue(null);

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/non-existent/reactions",
			authedRequest("/", { method: "DELETE" }),
			env,
		);

		expect(res.status).toBe(404);
	});

	it("returns 401 without session", async () => {
		mockSessionUser(null);
		const api = createApi();
		const res = await api.request("/api/app/posts/post-1/reactions", { method: "DELETE" }, env);

		expect(res.status).toBe(401);
	});
});

describe("GET /api/app/posts/:postId/my-reaction", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockSessionUser({ userId: "u1", name: "Tomek", role: "member" });
	});

	it("returns user reaction when it exists", async () => {
		mockGetPost.mockResolvedValue(samplePost);
		mockGetUserReaction.mockResolvedValue(sampleReaction);

		const api = createApi();
		const res = await api.request("/api/app/posts/post-1/my-reaction", authedRequest("/"), env);

		expect(res.status).toBe(200);
		const json = (await res.json()) as { data: { reactionType: string } };
		expect(json.data.reactionType).toBe("heart");
	});

	it("returns null when user has not reacted", async () => {
		mockGetPost.mockResolvedValue(samplePost);
		mockGetUserReaction.mockResolvedValue(null);

		const api = createApi();
		const res = await api.request("/api/app/posts/post-1/my-reaction", authedRequest("/"), env);

		expect(res.status).toBe(200);
		const json = (await res.json()) as { data: null };
		expect(json.data).toBeNull();
	});

	it("returns 404 when post does not exist", async () => {
		mockGetPost.mockResolvedValue(null);

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/non-existent/my-reaction",
			authedRequest("/"),
			env,
		);

		expect(res.status).toBe(404);
	});

	it("returns 401 without session", async () => {
		mockSessionUser(null);
		const api = createApi();
		const res = await api.request("/api/app/posts/post-1/my-reaction", {}, env);

		expect(res.status).toBe(401);
	});
});

describe("GET /api/app/posts/:postId/reactions/users", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockSessionUser({ userId: "u1", name: "Tomek", role: "member" });
	});

	it("returns reaction users list for any logged-in member", async () => {
		mockGetPost.mockResolvedValue(samplePost);
		const reactionWithUser = {
			id: "reaction-1",
			postId: "post-1",
			commentId: null,
			userId: "u1",
			reactionType: "heart" as const,
			createdAt: now,
			updatedAt: now,
			user: { name: "Tomek" },
		};
		mockGetReactionsWithUsers.mockResolvedValue([reactionWithUser]);

		const api = createApi();
		const res = await api.request("/api/app/posts/post-1/reactions/users", authedRequest("/"), env);

		expect(res.status).toBe(200);
		const json = (await res.json()) as { data: { userId: string; reactionType: string }[] };
		expect(json.data).toHaveLength(1);
		expect(json.data[0]?.userId).toBe("u1");
		expect(mockGetReactionsWithUsers).toHaveBeenCalledWith({ kind: "post", postId: "post-1" });
	});

	it("returns 404 when post does not exist", async () => {
		mockGetPost.mockResolvedValue(null);

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/non-existent/reactions/users",
			authedRequest("/"),
			env,
		);

		expect(res.status).toBe(404);
	});

	it("returns 401 without session", async () => {
		mockSessionUser(null);
		const api = createApi();
		const res = await api.request("/api/app/posts/post-1/reactions/users", {}, env);

		expect(res.status).toBe(401);
	});
});

describe("POST /api/app/posts/:postId/comments/:commentId/reactions", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockSessionUser({ userId: "u1", name: "Tomek", role: "member" });
		existingCommentTarget();
	});

	it("creates a COMMENT reaction with valid input", async () => {
		mockUpsertReaction.mockResolvedValue(sampleReaction);

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/post-1/comments/comment-1/reactions",
			authedRequest("/api/app/posts/post-1/comments/comment-1/reactions", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ reactionType: "flame" }),
			}),
			env,
		);

		expect(res.status).toBe(200);
		expect(mockUpsertReaction).toHaveBeenCalledWith({
			target: { kind: "comment", postId: "post-1", commentId: "comment-1" },
			userId: "u1",
			reactionType: "flame",
		});
	});

	it("returns 400 for invalid reaction type", async () => {
		const api = createApi();
		const res = await api.request(
			"/api/app/posts/post-1/comments/comment-1/reactions",
			authedRequest("/", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ reactionType: "thumbs_up" }),
			}),
			env,
		);

		expect(res.status).toBe(400);
	});

	it("returns 401 without session", async () => {
		mockSessionUser(null);
		const api = createApi();
		const res = await api.request(
			"/api/app/posts/post-1/comments/comment-1/reactions",
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ reactionType: "heart" }),
			},
			env,
		);

		expect(res.status).toBe(401);
	});
});

describe("DELETE /api/app/posts/:postId/comments/:commentId/reactions", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockSessionUser({ userId: "u1", name: "Tomek", role: "member" });
		existingCommentTarget();
	});

	it("deletes the user reaction for a comment", async () => {
		mockDeleteReaction.mockResolvedValue(true);

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/post-1/comments/comment-1/reactions",
			authedRequest("/api/app/posts/post-1/comments/comment-1/reactions", {
				method: "DELETE",
			}),
			env,
		);

		expect(res.status).toBe(200);
		expect(mockDeleteReaction).toHaveBeenCalledWith(
			{ kind: "comment", postId: "post-1", commentId: "comment-1" },
			"u1",
		);
	});
});

describe("GET /api/app/posts/:postId/comments/:commentId/reactions", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockSessionUser({ userId: "u1", name: "Tomek", role: "member" });
		existingCommentTarget();
	});

	it("returns reaction counts for a comment", async () => {
		const counts = new Map([["laugh" as const, 4]]);
		mockGetReactionCounts.mockResolvedValue(counts);

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/post-1/comments/comment-1/reactions",
			authedRequest("/"),
			env,
		);

		expect(res.status).toBe(200);
		const json = (await res.json()) as { data: Record<string, number> };
		expect(json.data.laugh).toBe(4);
		expect(mockGetReactionCounts).toHaveBeenCalledWith({
			kind: "comment",
			postId: "post-1",
			commentId: "comment-1",
		});
	});
});

describe("GET /api/app/posts/:postId/comments/:commentId/my-reaction", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockSessionUser({ userId: "u1", name: "Tomek", role: "member" });
		existingCommentTarget();
	});

	it("returns the user reaction for a comment", async () => {
		mockGetUserReaction.mockResolvedValue(sampleReaction);

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/post-1/comments/comment-1/my-reaction",
			authedRequest("/"),
			env,
		);

		expect(res.status).toBe(200);
		expect(mockGetUserReaction).toHaveBeenCalledWith(
			{ kind: "comment", postId: "post-1", commentId: "comment-1" },
			"u1",
		);
	});

	it("returns null when the user has not reacted", async () => {
		mockGetUserReaction.mockResolvedValue(null);

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/post-1/comments/comment-1/my-reaction",
			authedRequest("/"),
			env,
		);

		expect(res.status).toBe(200);
		const json = (await res.json()) as { data: null };
		expect(json.data).toBeNull();
	});
});

describe("GET /api/app/posts/:postId/comments/:commentId/reactions/users", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockSessionUser({ userId: "u1", name: "Tomek", role: "member" });
		existingCommentTarget();
	});

	it("returns reaction users list for a comment", async () => {
		const reactionWithUser = {
			id: "reaction-1",
			postId: "post-1",
			commentId: "comment-1",
			userId: "u1",
			reactionType: "flame" as const,
			createdAt: now,
			updatedAt: now,
			user: { name: "Tomek" },
		};
		mockGetReactionsWithUsers.mockResolvedValue([reactionWithUser]);

		const api = createApi();
		const res = await api.request(
			"/api/app/posts/post-1/comments/comment-1/reactions/users",
			authedRequest("/"),
			env,
		);

		expect(res.status).toBe(200);
		const json = (await res.json()) as { data: { userId: string }[] };
		expect(json.data).toHaveLength(1);
		expect(json.data[0]?.userId).toBe("u1");
		expect(mockGetReactionsWithUsers).toHaveBeenCalledWith({
			kind: "comment",
			postId: "post-1",
			commentId: "comment-1",
		});
	});
});

// Cel weryfikowany jak w trasie odpowiedzi: post i komentarz muszą istnieć, a komentarz
// należeć do tego posta — inaczej reakcje lądowałyby na nieistniejących już obiektach.
describe("comment-target routes — missing or foreign target", () => {
	const routes = [
		[
			"POST reactions",
			"/api/app/posts/post-1/comments/comment-1/reactions",
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ reactionType: "heart" }),
			},
		],
		[
			"DELETE reactions",
			"/api/app/posts/post-1/comments/comment-1/reactions",
			{ method: "DELETE" },
		],
		["GET reactions", "/api/app/posts/post-1/comments/comment-1/reactions", {}],
		["GET my-reaction", "/api/app/posts/post-1/comments/comment-1/my-reaction", {}],
		["GET users", "/api/app/posts/post-1/comments/comment-1/reactions/users", {}],
	] as const;

	const reactionQueries = [
		mockUpsertReaction,
		mockDeleteReaction,
		mockGetReactionCounts,
		mockGetUserReaction,
		mockGetReactionsWithUsers,
	];

	beforeEach(() => {
		vi.clearAllMocks();
		mockSessionUser({ userId: "u1", name: "Tomek", role: "member" });
		existingCommentTarget();
	});

	async function expectNotFoundWithoutReaction(path: string, init: RequestInit) {
		const api = createApi();
		const res = await api.request(path, authedRequest(path, init), env);

		expect(res.status).toBe(404);
		expect(reactionQueries.every((query) => query.mock.calls.length === 0)).toBe(true);
	}

	it.each(routes)("%s → 404 when the post does not exist", async (_label, path, init) => {
		mockGetPost.mockResolvedValue(null);

		await expectNotFoundWithoutReaction(path, init);

		expect(mockGetComment).not.toHaveBeenCalled();
	});

	it.each(routes)("%s → 404 when the comment does not exist", async (_label, path, init) => {
		mockGetComment.mockResolvedValue(null);

		await expectNotFoundWithoutReaction(path, init);
	});

	it.each(
		routes,
	)("%s → 404 when the comment belongs to another post", async (_label, path, init) => {
		mockGetComment.mockResolvedValue({ ...sampleComment, postId: "other-post" });

		await expectNotFoundWithoutReaction(path, init);
	});
});
