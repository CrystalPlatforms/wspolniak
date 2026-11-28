// SPDX-License-Identifier: AGPL-3.0-or-later
import { ApiError, api } from "@/api/client";
import type { MemberOption } from "@/db/identity/queries";
import type { ShareLoginRequest } from "@/db/instance/schema";

const VERIFY_URL = "/api/share/verify";
const LOGIN_URL = "/api/share/login";

const TOO_MANY_ATTEMPTS = "Zbyt wiele prób — odczekaj chwilę i spróbuj ponownie";
const INVALID_CODE = "Nieprawidłowy kod dostępu";
const LOGIN_FAILED = "Logowanie nie powiodło się";

export interface ShareVerifyResponse {
	isAdmin: boolean;
	members?: MemberOption[];
}

export interface ShareLoginResponse {
	redirectUrl: string;
}

/** Serwer odrzuca kod statusem: 429 = limit prób, 401 = zły kod, reszta = `fallback`. */
async function post<T>(url: string, body: ShareLoginRequest, fallback: string): Promise<T> {
	try {
		return await api.post<T>(url, body);
	} catch (error) {
		if (!(error instanceof ApiError)) throw error;
		const message =
			error.status === 429 ? TOO_MANY_ATTEMPTS : error.status === 401 ? INVALID_CODE : fallback;
		throw new Error(message, { cause: error });
	}
}

export function verifyShareCode(code: string): Promise<ShareVerifyResponse> {
	return post<ShareVerifyResponse>(VERIFY_URL, { code }, INVALID_CODE);
}

export function loginWithShareCode(code: string, memberId: string): Promise<ShareLoginResponse> {
	return post<ShareLoginResponse>(LOGIN_URL, { code, memberId }, LOGIN_FAILED);
}
