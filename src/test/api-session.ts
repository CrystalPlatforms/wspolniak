// SPDX-License-Identifier: AGPL-3.0-or-later
import { resolveSessionUser } from "@/db/identity/queries";
import type { SessionPayload } from "@/db/identity/session";

/**
 * Sesja, pod jaką działa `authMiddleware` w testach endpointów (null = wylogowany).
 * Plik testu musi mockować `@/db/identity/queries` z `resolveSessionUser: vi.fn()`.
 */
export function mockSessionUser(user: SessionPayload | null) {
	return vi.mocked(resolveSessionUser).mockResolvedValue(user);
}

/** Cookie wysyłane w żądaniach „zalogowanych” — wartość jest nieistotna, sesję decyduje mock. */
export const SESSION_COOKIE = "session=test-session";
