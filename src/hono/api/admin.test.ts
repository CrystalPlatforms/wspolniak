// SPDX-License-Identifier: AGPL-3.0-or-later
import { Hono } from "hono";
import { AppError } from "@/core/errors";
import {
	createMember,
	listActiveMembers,
	regenerateMemberToken,
	softDeleteMember,
	type User,
	updateMemberName,
} from "@/db/identity/queries";
import type { SessionPayload } from "@/db/identity/session";
import {
	getMaintenanceConfig,
	getShareCode,
	setShareCode,
	updateMaintenance,
} from "@/db/instance/queries";
import { getStatsSummary } from "@/db/stats";
import { mockSessionUser, SESSION_COOKIE } from "@/test/api-session";
import adminEndpoint from "./admin";

vi.mock("@/db/identity/queries", () => ({
	resolveSessionUser: vi.fn(),
	createMember: vi.fn(),
	listActiveMembers: vi.fn(),
	regenerateMemberToken: vi.fn(),
	softDeleteMember: vi.fn(),
	updateMemberName: vi.fn(),
}));

vi.mock("@/db/instance/queries", () => ({
	getMaintenanceConfig: vi.fn(),
	getShareCode: vi.fn(),
	setShareCode: vi.fn(),
	updateMaintenance: vi.fn(),
}));

vi.mock("@/db/stats", () => ({
	getStatsSummary: vi.fn(),
}));

const mockCreateMember = vi.mocked(createMember);
const mockListActiveMembers = vi.mocked(listActiveMembers);
const mockRegenerateMemberToken = vi.mocked(regenerateMemberToken);
const mockSoftDeleteMember = vi.mocked(softDeleteMember);
const mockUpdateMemberName = vi.mocked(updateMemberName);
const mockGetMaintenanceConfig = vi.mocked(getMaintenanceConfig);
const mockUpdateMaintenance = vi.mocked(updateMaintenance);
const mockGetShareCode = vi.mocked(getShareCode);
const mockSetShareCode = vi.mocked(setShareCode);
const mockGetStatsSummary = vi.mocked(getStatsSummary);

const APP_URL = "https://wspolniak.test";
const env = { SESSION_SECRET: "secret", APP_URL };

const admin: SessionPayload = { userId: "u1", name: "Tomek", role: "admin" };
const member: SessionPayload = { userId: "u2", name: "Kasia", role: "member" };

const adminUser: User = {
	id: "u1",
	name: "Tomek",
	role: "admin",
	tokenHash: "h1",
	deletedAt: null,
	createdAt: new Date(),
	aiOptIn: false,
	aiBlocked: false,
};

const memberUser: User = { ...adminUser, id: "u2", name: "Kasia", role: "member", tokenHash: "h2" };

function createApi() {
	const api = new Hono<{ Bindings: { SESSION_SECRET: string; APP_URL: string } }>().basePath(
		"/api",
	);
	api.route("/admin", adminEndpoint);
	return api;
}

/** Żądanie jako admin (sesję decyduje mock, nie wartość cookie). */
function adminRequest(path: string, method = "GET", payload?: unknown) {
	const headers = {
		Cookie: SESSION_COOKIE,
		...(payload === undefined ? {} : { "Content-Type": "application/json" }),
	};
	return createApi().request(
		path,
		{ method, headers, ...(payload === undefined ? {} : { body: JSON.stringify(payload) }) },
		env,
	);
}

async function errorBody(res: Response): Promise<{ error: string }> {
	return (await res.json()) as { error: string };
}

beforeEach(() => {
	vi.clearAllMocks();
	mockSessionUser(admin);
});

describe("POST /api/admin/members", () => {
	it("creates a member and returns the magic link", async () => {
		mockCreateMember.mockResolvedValue({ user: memberUser, plaintextToken: "raw-token" });

		const res = await adminRequest("/api/admin/members", "POST", { name: "  Kasia  " });

		expect(res.status).toBe(201);
		const body = (await res.json()) as {
			data: { user: { id: string; name: string; role: string }; magicLink: string };
		};
		expect(body.data.user).toEqual({ id: "u2", name: "Kasia", role: "member" });
		expect(body.data.magicLink).toBe(`${APP_URL}/app/u/raw-token`);
		expect(mockCreateMember).toHaveBeenCalledWith("Kasia");
	});

	it("returns 400 with 'Name is required' when the name is missing", async () => {
		const res = await adminRequest("/api/admin/members", "POST", {});

		expect(res.status).toBe(400);
		expect(await errorBody(res)).toEqual({ error: "Name is required" });
		expect(mockCreateMember).not.toHaveBeenCalled();
	});

	it("returns 401 without a session", async () => {
		mockSessionUser(null);

		const res = await adminRequest("/api/admin/members", "POST", { name: "Kasia" });

		expect(res.status).toBe(401);
	});
});

describe("GET /api/admin/members", () => {
	it("returns list of active members", async () => {
		mockListActiveMembers.mockResolvedValue([adminUser, memberUser]);

		const res = await adminRequest("/api/admin/members");

		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: { id: string; name: string; role: string }[] };
		expect(body.data).toHaveLength(2);
		expect(body.data[0]?.name).toBe("Tomek");
	});
});

describe("POST /api/admin/members/:id/regenerate", () => {
	it("regenerates token and returns new magic link", async () => {
		mockRegenerateMemberToken.mockResolvedValue({ plaintextToken: "new-token" });

		const res = await adminRequest("/api/admin/members/m1/regenerate", "POST");

		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: { magicLink: string } };
		expect(body.data.magicLink).toBe(`${APP_URL}/app/u/new-token`);
		expect(mockRegenerateMemberToken).toHaveBeenCalledWith("m1");
	});
});

describe("DELETE /api/admin/members/:id", () => {
	it("soft-deletes a member", async () => {
		mockSoftDeleteMember.mockResolvedValue(undefined);

		const res = await adminRequest("/api/admin/members/m1", "DELETE");

		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: { deleted: boolean } };
		expect(body.data.deleted).toBe(true);
		expect(mockSoftDeleteMember).toHaveBeenCalledWith("m1");
	});
});

describe("PATCH /api/admin/members/:id", () => {
	const patch = (payload: unknown) => adminRequest("/api/admin/members/m1", "PATCH", payload);

	beforeEach(() => {
		mockUpdateMemberName.mockResolvedValue({ ...memberUser, name: "Kasia-Nowa" });
	});

	it("renames a member and returns the new name", async () => {
		const res = await patch({ name: "Kasia-Nowa" });

		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: { id: string; name: string } };
		expect(body.data).toEqual({ id: "u2", name: "Kasia-Nowa" });
		expect(mockUpdateMemberName).toHaveBeenCalledWith("m1", "Kasia-Nowa");
	});

	it("trims surrounding whitespace from the name", async () => {
		const res = await patch({ name: "  Kasia  " });

		expect(res.status).toBe(200);
		expect(mockUpdateMemberName).toHaveBeenCalledWith("m1", "Kasia");
	});

	it("returns 400 with 'Name is required' when the name is empty or missing", async () => {
		for (const payload of [{ name: "" }, { name: "   " }, {}]) {
			const res = await patch(payload);

			expect(res.status).toBe(400);
			expect(await errorBody(res)).toEqual({ error: "Name is required" });
		}
		expect(mockUpdateMemberName).not.toHaveBeenCalled();
	});

	it("accepts a name of exactly 30 characters", async () => {
		const exact = "a".repeat(30);
		mockUpdateMemberName.mockResolvedValue({ ...memberUser, name: exact });

		const res = await patch({ name: exact });

		expect(res.status).toBe(200);
		expect(mockUpdateMemberName).toHaveBeenCalledWith("m1", exact);
	});

	it("returns 400 with 'Name max 30 characters' when the name is longer than 30", async () => {
		const res = await patch({ name: "a".repeat(31) });

		expect(res.status).toBe(400);
		expect(await errorBody(res)).toEqual({ error: "Name max 30 characters" });
		expect(mockUpdateMemberName).not.toHaveBeenCalled();
	});

	it("returns 403 for a non-admin member", async () => {
		mockSessionUser(member);

		const res = await patch({ name: "Kasia" });

		expect(res.status).toBe(403);
		expect(mockUpdateMemberName).not.toHaveBeenCalled();
	});
});

describe("admin authorization", () => {
	it("returns 403 for non-admin member on all admin endpoints", async () => {
		mockSessionUser(member);

		const res = await adminRequest("/api/admin/members");

		expect(res.status).toBe(403);
		expect(await errorBody(res)).toEqual({ error: "Forbidden" });
	});

	it("returns 401 without a session", async () => {
		mockSessionUser(null);

		const res = await adminRequest("/api/admin/members");

		expect(res.status).toBe(401);
	});
});

describe("GET /api/admin/maintenance", () => {
	it("returns current maintenance config", async () => {
		mockGetMaintenanceConfig.mockResolvedValue({
			enabled: true,
			message: "Naprawa",
			subtitle: "Wróć",
			icon: "wrench",
		});

		const res = await adminRequest("/api/admin/maintenance");

		expect(res.status).toBe(200);
		const body = (await res.json()) as {
			data: { enabled: boolean; message: string; subtitle: string; icon: string };
		};
		expect(body.data).toEqual({
			enabled: true,
			message: "Naprawa",
			subtitle: "Wróć",
			icon: "wrench",
		});
	});
});

describe("PUT /api/admin/maintenance", () => {
	const put = (payload: unknown) => adminRequest("/api/admin/maintenance", "PUT", payload);

	beforeEach(() => {
		mockGetMaintenanceConfig.mockResolvedValue({
			enabled: true,
			message: "X",
			subtitle: "Y",
			icon: "wrench",
		});
	});

	it("updates all fields and returns the new config", async () => {
		const res = await put({ enabled: true, message: "X", subtitle: "Y", icon: "wrench" });

		expect(res.status).toBe(200);
		expect(mockUpdateMaintenance).toHaveBeenCalledWith({
			enabled: true,
			message: "X",
			subtitle: "Y",
			icon: "wrench",
		});
	});

	it("trims and forwards partial update (only enabled)", async () => {
		const res = await put({ enabled: true });

		expect(res.status).toBe(200);
		expect(mockUpdateMaintenance).toHaveBeenCalledWith({ enabled: true });
	});

	it("forwards an empty text and a non-boolean enabled as no change", async () => {
		const res = await put({ enabled: "tak", message: "", subtitle: "   " });

		expect(res.status).toBe(200);
		expect(mockUpdateMaintenance).toHaveBeenCalledWith({});
	});

	it("accepts texts of exactly the limits", async () => {
		const res = await put({
			message: "a".repeat(200),
			subtitle: "b".repeat(100),
			icon: "c".repeat(50),
		});

		expect(res.status).toBe(200);
	});

	it("rejects message longer than 200 characters", async () => {
		const res = await put({ message: "a".repeat(201) });

		expect(res.status).toBe(400);
		expect(await errorBody(res)).toEqual({ error: "Message max 200 characters" });
		expect(mockUpdateMaintenance).not.toHaveBeenCalled();
	});

	it("rejects subtitle longer than 100 characters", async () => {
		const res = await put({ subtitle: "a".repeat(101) });

		expect(res.status).toBe(400);
		expect(await errorBody(res)).toEqual({ error: "Subtitle max 100 characters" });
	});

	it("rejects icon longer than 50 characters", async () => {
		const res = await put({ icon: "a".repeat(51) });

		expect(res.status).toBe(400);
		expect(await errorBody(res)).toEqual({ error: "Icon max 50 characters" });
	});
});

describe("GET /api/admin/stats", () => {
	it("returns the stats summary", async () => {
		const summary = {
			dau: 3,
			wau: 5,
			photosLast7Days: 12,
			pushDeliveryLast7Days: { attempts: 10, successes: 8, rate: 0.8 },
			totalPosts: 150,
			totalComments: 800,
			totalPhotos: 320,
			totalReactions: 1240,
			totalMentions: 95,
			windowStart: "2026-06-30T12:00:00.000Z",
			windowEnd: "2026-07-07T12:00:00.000Z",
		};
		mockGetStatsSummary.mockResolvedValue(summary);

		const res = await adminRequest("/api/admin/stats");

		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: typeof summary };
		expect(body.data).toEqual(summary);
	});

	it("returns 403 for a non-admin member", async () => {
		mockSessionUser(member);

		const res = await adminRequest("/api/admin/stats");

		expect(res.status).toBe(403);
	});
});

// #166 — kod dostępu /share: odczyt + zapis (admin-only, guardy globalne).
// Format kodu pilnuje shareCodeSchema (schema.test.ts) — tutaj mapowanie na
// odpowiedź API i wymóg niepustego kodu.
describe("share-code (#166)", () => {
	const put = (payload: unknown) => adminRequest("/api/admin/share-code", "PUT", payload);

	it("GET returns the current share code", async () => {
		mockGetShareCode.mockResolvedValue("4826");

		const res = await adminRequest("/api/admin/share-code");

		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: { code: string | null } };
		expect(body.data.code).toBe("4826");
	});

	it("PUT saves a valid code trimmed via setShareCode", async () => {
		const res = await put({ code: "  4827  " });

		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: { code: string } };
		expect(body.data.code).toBe("4827");
		expect(mockSetShareCode).toHaveBeenCalledWith("4827");
	});

	it("PUT returns 400 for a missing/empty code", async () => {
		const res = await put({ code: "   " });

		expect(res.status).toBe(400);
		expect(await errorBody(res)).toEqual({ error: "Code is required" });
		expect(mockSetShareCode).not.toHaveBeenCalled();
	});

	it("PUT returns 400 with the digits rule for a non-digit code", async () => {
		const res = await put({ code: "rodzina-27" });

		expect(res.status).toBe(400);
		expect(await errorBody(res)).toEqual({ error: "Share code must be 4-20 digits" });
		expect(mockSetShareCode).not.toHaveBeenCalled();
	});

	it("surfaces an AppError thrown by the service as { error } with its status", async () => {
		mockSetShareCode.mockRejectedValue(new AppError("Baza niedostępna", 503));

		const res = await put({ code: "4827" });

		expect(res.status).toBe(503);
		expect(await errorBody(res)).toEqual({ error: "Baza niedostępna" });
	});
});
