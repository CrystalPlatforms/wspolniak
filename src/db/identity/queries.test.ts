// SPDX-License-Identifier: AGPL-3.0-or-later
import {
	createMember,
	createUser,
	findUserByTokenHash,
	listActiveMembers,
	listMembersForMentions,
	regenerateMemberToken,
	resolveSessionUser,
	softDeleteMember,
	updateMemberName,
} from "./queries";
import { verifySessionCookie } from "./session";
import { users } from "./table";

vi.mock("@/db/setup", () => ({
	getDb: vi.fn(),
}));

vi.mock("@/db/identity/crypto", () => ({
	generateToken: vi.fn(),
}));

vi.mock("./session", () => ({
	verifySessionCookie: vi.fn(),
}));

import { generateToken } from "@/db/identity/crypto";
import { getDb } from "@/db/setup";

const mockGenerateToken = vi.mocked(generateToken);
const mockVerifySession = vi.mocked(verifySessionCookie);

const mockGetDb = vi.mocked(getDb);

describe("resolveSessionUser", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	const dbUser = {
		id: "u1",
		name: "Tomek",
		role: "admin",
		tokenHash: "hash",
		deletedAt: null,
		createdAt: new Date(),
	};

	function mockActiveUser(rows: unknown[]) {
		const where = vi.fn().mockResolvedValue(rows);
		const from = vi.fn().mockReturnValue({ where });
		mockGetDb.mockReturnValue({ select: vi.fn().mockReturnValue({ from }) } as never);
	}

	it("returns id, name and role from the database, not from the cookie", async () => {
		mockVerifySession.mockResolvedValue({ userId: "u1", name: "Stare imię", role: "member" });
		mockActiveUser([dbUser]);

		await expect(resolveSessionUser("cookie", "secret")).resolves.toEqual({
			userId: "u1",
			name: "Tomek",
			role: "admin",
		});
		expect(mockVerifySession).toHaveBeenCalledWith("cookie", "secret");
	});

	it("returns null for an invalid cookie without touching the database", async () => {
		mockVerifySession.mockResolvedValue(null);

		await expect(resolveSessionUser("cookie", "secret")).resolves.toBeNull();
		expect(mockGetDb).not.toHaveBeenCalled();
	});

	it("returns null when the account is soft-deleted", async () => {
		mockVerifySession.mockResolvedValue({ userId: "u1", name: "Tomek", role: "admin" });
		mockActiveUser([]);

		await expect(resolveSessionUser("cookie", "secret")).resolves.toBeNull();
	});

	it("returns null without a token", async () => {
		await expect(resolveSessionUser(undefined, "secret")).resolves.toBeNull();
		expect(mockVerifySession).not.toHaveBeenCalled();
	});
});

describe("createMember", () => {
	it("creates a user with role 'member' and returns plaintext token", async () => {
		mockGenerateToken.mockResolvedValue({ plaintext: "raw-token", hash: "hashed-token" });
		const mockReturning = vi.fn().mockResolvedValue([
			{
				id: "member-id",
				name: "Kasia",
				role: "member",
				tokenHash: "hashed-token",
				deletedAt: null,
				createdAt: new Date(),
			},
		]);
		const mockInsert = vi.fn().mockReturnValue({
			values: vi.fn().mockReturnValue({ returning: mockReturning }),
		});
		mockGetDb.mockReturnValue({ insert: mockInsert } as never);

		const result = await createMember("Kasia");

		expect(mockGenerateToken).toHaveBeenCalled();
		expect(mockInsert).toHaveBeenCalledWith(users);
		expect(result.user.name).toBe("Kasia");
		expect(result.user.role).toBe("member");
		expect(result.plaintextToken).toBe("raw-token");
	});
});

describe("createUser", () => {
	it("inserts a user with name, role, and tokenHash", async () => {
		const mockReturning = vi.fn().mockResolvedValue([
			{
				id: "user-id",
				name: "Tomek",
				role: "admin",
				tokenHash: "abc123hash",
				deletedAt: null,
				createdAt: new Date(),
			},
		]);
		const mockInsert = vi.fn().mockReturnValue({
			values: vi.fn().mockReturnValue({ returning: mockReturning }),
		});
		mockGetDb.mockReturnValue({ insert: mockInsert } as never);

		const result = await createUser({
			name: "Tomek",
			role: "admin",
			tokenHash: "abc123hash",
		});

		expect(mockInsert).toHaveBeenCalledWith(users);
		expect(result.name).toBe("Tomek");
		expect(result.role).toBe("admin");
		expect(result.tokenHash).toBe("abc123hash");
	});
});

describe("findUserByTokenHash", () => {
	it("returns user for valid token hash", async () => {
		const user = {
			id: "user-1",
			name: "Tomek",
			role: "admin",
			tokenHash: "abc123hash",
			deletedAt: null,
			createdAt: new Date(),
		};
		const mockWhere = vi.fn().mockResolvedValue([user]);
		const mockFrom = vi.fn().mockReturnValue({ where: mockWhere });
		const mockSelect = vi.fn().mockReturnValue({ from: mockFrom });
		mockGetDb.mockReturnValue({ select: mockSelect } as never);

		const result = await findUserByTokenHash("abc123hash");

		expect(result).toEqual(user);
	});

	it("returns null for unknown token hash", async () => {
		const mockOrderBy = vi.fn().mockResolvedValue([]);
		const mockWhere = vi.fn().mockReturnValue({ orderBy: mockOrderBy });
		const mockFrom = vi.fn().mockReturnValue({ where: mockWhere });
		const mockSelect = vi.fn().mockReturnValue({ from: mockFrom });
		mockGetDb.mockReturnValue({ select: mockSelect } as never);

		const result = await findUserByTokenHash("unknown-hash");

		expect(result).toBeNull();
	});

	it("returns null for soft-deleted user", async () => {
		const mockOrderBy = vi.fn().mockResolvedValue([]);
		const mockWhere = vi.fn().mockReturnValue({ orderBy: mockOrderBy });
		const mockFrom = vi.fn().mockReturnValue({ where: mockWhere });
		const mockSelect = vi.fn().mockReturnValue({ from: mockFrom });
		mockGetDb.mockReturnValue({ select: mockSelect } as never);

		const result = await findUserByTokenHash("deleted-user-hash");

		expect(result).toBeNull();
	});
});

describe("listActiveMembers", () => {
	it("returns only non-deleted users", async () => {
		const activeUsers = [
			{
				id: "u1",
				name: "Tomek",
				role: "admin",
				tokenHash: "h1",
				deletedAt: null,
				createdAt: new Date(),
			},
			{
				id: "u2",
				name: "Kasia",
				role: "member",
				tokenHash: "h2",
				deletedAt: null,
				createdAt: new Date(),
			},
		];
		const mockOrderBy = vi.fn().mockResolvedValue(activeUsers);
		const mockWhere = vi.fn().mockReturnValue({ orderBy: mockOrderBy });
		const mockFrom = vi.fn().mockReturnValue({ where: mockWhere });
		const mockSelect = vi.fn().mockReturnValue({ from: mockFrom });
		mockGetDb.mockReturnValue({ select: mockSelect } as never);

		const result = await listActiveMembers();

		expect(result).toEqual(activeUsers);
		expect(result).toHaveLength(2);
	});

	it("returns empty array when no active users exist", async () => {
		const mockOrderBy = vi.fn().mockResolvedValue([]);
		const mockWhere = vi.fn().mockReturnValue({ orderBy: mockOrderBy });
		const mockFrom = vi.fn().mockReturnValue({ where: mockWhere });
		const mockSelect = vi.fn().mockReturnValue({ from: mockFrom });
		mockGetDb.mockReturnValue({ select: mockSelect } as never);

		const result = await listActiveMembers();

		expect(result).toEqual([]);
	});
});

describe("regenerateMemberToken", () => {
	it("generates a new token and updates the user's tokenHash", async () => {
		mockGenerateToken.mockResolvedValue({ plaintext: "new-token", hash: "new-hash" });
		const mockWhere = vi.fn().mockResolvedValue([
			{
				id: "u2",
				name: "Kasia",
				role: "member",
				tokenHash: "new-hash",
				deletedAt: null,
				createdAt: new Date(),
			},
		]);
		const mockSet = vi.fn().mockReturnValue({ where: mockWhere });
		const mockUpdate = vi.fn().mockReturnValue({ set: mockSet });
		mockGetDb.mockReturnValue({ update: mockUpdate } as never);

		const result = await regenerateMemberToken("u2");

		expect(mockGenerateToken).toHaveBeenCalled();
		expect(mockUpdate).toHaveBeenCalledWith(users);
		expect(result.plaintextToken).toBe("new-token");
	});
});

describe("softDeleteMember", () => {
	it("sets deletedAt timestamp on the user", async () => {
		const mockOrderBy = vi.fn().mockResolvedValue([]);
		const mockWhere = vi.fn().mockReturnValue({ orderBy: mockOrderBy });
		const mockSet = vi.fn().mockReturnValue({ where: mockWhere });
		const mockUpdate = vi.fn().mockReturnValue({ set: mockSet });
		mockGetDb.mockReturnValue({ update: mockUpdate } as never);

		await softDeleteMember("u2");

		expect(mockUpdate).toHaveBeenCalledWith(users);
		expect(mockSet).toHaveBeenCalledWith(expect.objectContaining({ deletedAt: expect.any(Date) }));
	});
});

describe("listMembersForMentions", () => {
	function mockSelectChain(rows: unknown[]) {
		const mockLimit = vi.fn().mockResolvedValue(rows);
		const mockOrderBy = vi.fn().mockReturnValue({ limit: mockLimit });
		const mockWhere = vi.fn().mockReturnValue({ orderBy: mockOrderBy });
		const mockFrom = vi.fn().mockReturnValue({ where: mockWhere });
		const mockSelect = vi.fn().mockReturnValue({ from: mockFrom });
		mockGetDb.mockReturnValue({ select: mockSelect } as never);
	}

	it("returns id+name of active members matching the query", async () => {
		mockSelectChain([{ id: "u2", name: "Ania" }]);

		const result = await listMembersForMentions("an");

		expect(result).toEqual([{ id: "u2", name: "Ania" }]);
	});

	it("returns all active members when query is empty", async () => {
		mockSelectChain([
			{ id: "u1", name: "Tomek" },
			{ id: "u2", name: "Ania" },
		]);

		const result = await listMembersForMentions("");

		expect(result).toHaveLength(2);
	});
});

describe("updateMemberName", () => {
	it("updates the user's name and returns the updated row", async () => {
		const updated = {
			id: "u2",
			name: "Kasia-Nowa",
			role: "member",
			tokenHash: "h2",
			deletedAt: null,
			createdAt: new Date(),
		};
		const mockReturning = vi.fn().mockResolvedValue([updated]);
		const mockWhere = vi.fn().mockReturnValue({ returning: mockReturning });
		const mockSet = vi.fn().mockReturnValue({ where: mockWhere });
		const mockUpdate = vi.fn().mockReturnValue({ set: mockSet });
		mockGetDb.mockReturnValue({ update: mockUpdate } as never);

		const result = await updateMemberName("u2", "Kasia-Nowa");

		expect(mockUpdate).toHaveBeenCalledWith(users);
		expect(mockSet).toHaveBeenCalledWith(expect.objectContaining({ name: "Kasia-Nowa" }));
		expect(mockWhere).toHaveBeenCalled();
		expect(result).toEqual(updated);
		expect(result.name).toBe("Kasia-Nowa");
	});
});

describe("getActiveAdmin", () => {
	function mockSelectLimitChain(rows: unknown[]) {
		const mockLimit = vi.fn().mockResolvedValue(rows);
		const mockWhere = vi.fn().mockReturnValue({ limit: mockLimit });
		const mockFrom = vi.fn().mockReturnValue({ where: mockWhere });
		const mockSelect = vi.fn().mockReturnValue({ from: mockFrom });
		mockGetDb.mockReturnValue({ select: mockSelect } as never);
	}

	it("returns the single active admin (role=admin, not deleted)", async () => {
		const admin = {
			id: "admin-1",
			name: "Tomek",
			role: "admin",
			tokenHash: "h",
			deletedAt: null,
			createdAt: new Date(),
		};
		mockSelectLimitChain([admin]);
		const { getActiveAdmin } = await import("./queries");

		const result = await getActiveAdmin();

		expect(result).toEqual(admin);
	});

	it("returns null when no active admin exists", async () => {
		mockSelectLimitChain([]);
		const { getActiveAdmin } = await import("./queries");

		const result = await getActiveAdmin();

		expect(result).toBeNull();
	});
});
