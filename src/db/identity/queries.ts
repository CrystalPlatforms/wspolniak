// SPDX-License-Identifier: AGPL-3.0-or-later
import type { InferSelectModel } from "drizzle-orm";
import { and, asc, eq, ilike, isNull } from "drizzle-orm";
import { firstRow, requireRow } from "@/db/rows";
import { findActiveSession, findOrAdoptSession, touchSession } from "@/db/sessions";
import { getDb } from "@/db/setup";
import { deviceLabelFromUserAgent } from "@/lib/device-label";
import { generateToken } from "./crypto";
import { type SessionPayload, verifySessionCookie } from "./session";
import { type Role, users } from "./table";

export type User = InferSelectModel<typeof users>;

interface CreateUserInput {
	name: string;
	role: Role;
	tokenHash: string;
}

export async function createUser(input: CreateUserInput) {
	const rows = await getDb()
		.insert(users)
		.values({ id: crypto.randomUUID(), ...input })
		.returning();

	return requireRow(rows, "createUser");
}

export async function createMember(name: string) {
	const { plaintext, hash } = await generateToken();
	const user = await createUser({ name, role: "member", tokenHash: hash });
	return { user, plaintextToken: plaintext };
}

export async function listActiveMembers(): Promise<User[]> {
	return getDb().select().from(users).where(isNull(users.deletedAt)).orderBy(asc(users.createdAt));
}

export async function regenerateMemberToken(userId: string) {
	const { plaintext, hash } = await generateToken();
	await getDb().update(users).set({ tokenHash: hash }).where(eq(users.id, userId));
	return { plaintextToken: plaintext };
}

export async function softDeleteMember(userId: string) {
	await getDb().update(users).set({ deletedAt: new Date() }).where(eq(users.id, userId));
}

export async function updateMemberName(userId: string, name: string): Promise<User> {
	const rows = await getDb().update(users).set({ name }).where(eq(users.id, userId)).returning();

	return requireRow(rows, "updateMemberName");
}

export async function findActiveUserById(id: string): Promise<User | null> {
	const rows = await getDb()
		.select()
		.from(users)
		.where(and(eq(users.id, id), isNull(users.deletedAt)));

	return firstRow(rows);
}

/**
 * Sesja z tokenu cookie: null, gdy token jest nieważny, sesja odwołana/przedawniona
 * albo konto już nie istnieje. Imię i rola pochodzą z bazy, nie z podpisu — usunięcie
 * członka unieważnia sesję.
 *
 * Rejestr sesji (#258): ciasteczka z numerem sesji walidowane po rekordzie; legacy
 * (bez numeru) adopcja po parze (userId, iat) — jeden rekord, etykieta z User-Agent
 * żądania; odwołany rekord (nagrobek) uniemożliwia wskrzeszenie. lastActiveAt
 * aktualizowana najwyżej raz na minutę (throttle w domenie sesji).
 */
export async function resolveSessionUser(
	token: string | undefined,
	secret: string,
	userAgent?: string | null,
): Promise<SessionPayload | null> {
	if (!token) return null;
	const payload = await verifySessionCookie(token, secret);
	if (!payload) return null;
	const now = new Date();

	const session = payload.sessionId
		? await findActiveSession(payload.sessionId, now)
		: typeof payload.iat === "number"
			? await findOrAdoptSession(
					payload.userId,
					new Date(payload.iat * 1000),
					deviceLabelFromUserAgent(userAgent),
					now,
				)
			: null;
	if (!session || session.userId !== payload.userId) return null;

	await touchSession(session.id, now);

	const user = await findActiveUserById(payload.userId);
	if (!user) return null;
	return {
		userId: user.id,
		name: user.name,
		role: user.role,
		iat: payload.iat,
		sessionId: session.id,
	};
}

export async function findUserByTokenHash(tokenHash: string): Promise<User | null> {
	const rows = await getDb()
		.select()
		.from(users)
		.where(and(eq(users.tokenHash, tokenHash), isNull(users.deletedAt)));

	return firstRow(rows);
}

/**
 * Jedyny aktywny admin (role='admin', niezablokowany): autor postów "D-0" crona
 * kalendarza i logowanie admina kodem dostępu. Brak admina → null.
 */
export async function getActiveAdmin(): Promise<User | null> {
	const rows = await getDb()
		.select()
		.from(users)
		.where(and(eq(users.role, "admin"), isNull(users.deletedAt)))
		.orderBy(asc(users.createdAt))
		.limit(1);

	return firstRow(rows);
}

export interface MemberOption {
	id: string;
	name: string;
}

/** Dropdown @mention pokazuje pierwsze tyle trafień — rodzina, nie katalog. */
const MEMBER_SUGGESTION_LIMIT = 20;

/** Aktywni członkowie do dropdownu @mention, opcjonalnie filtrowani po imieniu (case-insensitive, contains). */
export async function listMembersForMentions(query?: string): Promise<MemberOption[]> {
	const trimmed = query?.trim() ?? "";
	const condition = trimmed
		? and(isNull(users.deletedAt), ilike(users.name, `%${trimmed}%`))
		: isNull(users.deletedAt);

	return getDb()
		.select({ id: users.id, name: users.name })
		.from(users)
		.where(condition)
		.orderBy(asc(users.name))
		.limit(MEMBER_SUGGESTION_LIMIT);
}
