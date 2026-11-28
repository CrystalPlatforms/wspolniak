// SPDX-License-Identifier: AGPL-3.0-or-later

import { constantTimeEqual, hmacSha256Base64Url } from "@/lib/crypto";
import { base64UrlToText, textToBase64Url } from "@/lib/encoding";
import type { Role } from "./table";

export const SESSION_COOKIE_NAME = "session";

/** Tyle ważny jest podpis w cookie — i tyle samo cookie trwa w przeglądarce. */
const SESSION_TTL_SECONDS = 365 * 24 * 60 * 60;

interface SessionUser {
	id: string;
	name: string;
	role: Role;
}

export interface SessionPayload {
	userId: string;
	name: string;
	role: Role;
}

export function sessionCookieOptions(secure: boolean): {
	httpOnly: true;
	secure: boolean;
	sameSite: "Lax";
	path: "/";
	maxAge: number;
} {
	return {
		httpOnly: true,
		secure,
		sameSite: "Lax",
		path: "/",
		maxAge: SESSION_TTL_SECONDS,
	};
}

/** Sesja jako JWT HS256: `header.payload.signature`, wszystko base64url, podpisane HMAC-em sekretu. */
export async function createSessionCookie(user: SessionUser, secret: string): Promise<string> {
	const now = Math.floor(Date.now() / 1000);
	const header = textToBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
	const payload = textToBase64Url(
		JSON.stringify({
			userId: user.id,
			name: user.name,
			role: user.role,
			iat: now,
			exp: now + SESSION_TTL_SECONDS,
		}),
	);
	const signingInput = `${header}.${payload}`;

	return `${signingInput}.${await hmacSha256Base64Url(secret, signingInput)}`;
}

/** null, gdy podpis nie pasuje, token nie jest JWT albo wygasł. */
export async function verifySessionCookie(
	token: string,
	secret: string,
): Promise<SessionPayload | null> {
	const [encodedHeader, encodedPayload, signature, ...rest] = token.split(".");
	if (!encodedHeader || !encodedPayload || !signature || rest.length > 0) return null;

	const expectedSignature = await hmacSha256Base64Url(secret, `${encodedHeader}.${encodedPayload}`);
	if (!constantTimeEqual(signature, expectedSignature)) return null;

	try {
		const payload = JSON.parse(base64UrlToText(encodedPayload));
		const now = Math.floor(Date.now() / 1000);
		if (typeof payload.exp === "number" && payload.exp < now) return null;

		return {
			userId: payload.userId,
			name: payload.name,
			role: payload.role,
		};
	} catch {
		return null;
	}
}
