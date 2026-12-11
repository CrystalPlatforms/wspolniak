// SPDX-License-Identifier: AGPL-3.0-or-later
import { api } from "@/api/client";

const SESSIONS_URL = "/api/app/sessions";

/** Jedna sesja z listy członka; `current` = sesja, którą wykonano żądanie o listę. */
export interface MemberSession {
	id: string;
	deviceLabel: string;
	lastActiveAt: string;
	current: boolean;
}

/** Jedna sesja z listy admina dla członka; bez flagi bieżącej. */
export interface AdminMemberSession {
	id: string;
	deviceLabel: string;
	lastActiveAt: string;
	createdAt: string;
}

/** Aktywne sesje zalogowanego członka, najświeższa aktywność najpierw. */
export async function fetchSessions(): Promise<MemberSession[]> {
	const json = await api.get<{ data: MemberSession[] }>(SESSIONS_URL);
	return json.data;
}

/** Zdalne wylogowanie jednej własnej sesji (zgubiony telefon). */
export async function revokeSession(sessionId: string): Promise<void> {
	await api.delete(`${SESSIONS_URL}/${sessionId}`);
}

const MEMBER_SESSIONS_URL = (memberId: string) => `/api/admin/members/${memberId}/sessions`;

/** Aktywne sesje zasilą dialog „i" członka w panelu (issue UI); bez flagi bieżącej. */
export async function fetchMemberSessions(memberId: string): Promise<AdminMemberSession[]> {
	const json = await api.get<{ data: AdminMemberSession[] }>(MEMBER_SESSIONS_URL(memberId));
	return json.data;
}

/** Odwołanie pojedynczej sesji członka przez admina. */
export async function revokeMemberSession(memberId: string, sessionId: string): Promise<void> {
	await api.delete(`${MEMBER_SESSIONS_URL(memberId)}/${sessionId}`);
}

/** Odwołanie wszystkich aktywnych sesji członka jednym aktem; zwraca liczbę odwołanych. */
export async function revokeAllMemberSessions(memberId: string): Promise<number> {
	const json = await api.post<{ data: { revoked: number } }>(
		`${MEMBER_SESSIONS_URL(memberId)}/revoke-all`,
	);
	return json.data.revoked;
}
