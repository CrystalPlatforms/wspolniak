// SPDX-License-Identifier: AGPL-3.0-or-later
// Google/YouTube OAuth + token lifecycle. Pure over an injected config and
// fetcher, so tests mock only the system boundary (Google's API), never our
// own modules.

import type { ContentfulStatusCode } from "hono/utils/http-status";
import { AppError } from "@/core/errors";
import { constantTimeEqual, hmacSha256Base64Url } from "@/lib/crypto";
import { base64UrlToText, bytesToBase64Url, textToBase64Url } from "@/lib/encoding";

export interface YoutubeConfig {
	clientId: string;
	clientSecret: string;
	redirectUri: string;
	stateSecret: string;
}

const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const CHANNELS_ENDPOINT = "https://www.googleapis.com/youtube/v3/channels";

// upload (F2) + full youtube scope (channel read, delete) requested up front so
// the admin consents once and we never force a re-auth later.
const SCOPES = [
	"https://www.googleapis.com/auth/youtube.upload",
	"https://www.googleapis.com/auth/youtube",
].join(" ");

export function buildAuthorizationUrl(state: string, config: YoutubeConfig): string {
	const params = new URLSearchParams({
		client_id: config.clientId,
		redirect_uri: config.redirectUri,
		response_type: "code",
		scope: SCOPES,
		access_type: "offline",
		prompt: "consent",
		state,
	});
	return `${AUTH_ENDPOINT}?${params}`;
}

interface TokenGrant {
	accessToken: string;
	expiresIn: number;
	/** Wracają tylko przy wymianie kodu — odświeżanie nie odsyła refresh tokenu. */
	refreshToken?: string;
}

/**
 * Wspólny POST do punktu tokenów Google dla obu grantów. Odpowiedź 2xx bez access
 * tokenu to awaria po stronie Google, nie błąd użytkownika — wychodzi jako 502.
 */
async function requestTokenGrant(
	grant: Record<string, string>,
	config: YoutubeConfig,
	fetchFn: typeof fetch,
	action: string,
): Promise<TokenGrant> {
	const body = new URLSearchParams({
		...grant,
		client_id: config.clientId,
		client_secret: config.clientSecret,
	});
	const res = await fetchFn(TOKEN_ENDPOINT, {
		method: "POST",
		headers: { "content-type": "application/x-www-form-urlencoded" },
		body: body.toString(),
	});
	if (!res.ok) throw youtubeError(res, action);

	const data = (await res.json()) as {
		access_token?: string;
		refresh_token?: string;
		expires_in?: number;
	};
	if (!data.access_token || data.expires_in === undefined) {
		throw new AppError("YouTube: odpowiedź nie zawiera tokenu", 502);
	}
	return {
		accessToken: data.access_token,
		expiresIn: data.expires_in,
		refreshToken: data.refresh_token,
	};
}

export async function exchangeCodeForTokens(
	code: string,
	config: YoutubeConfig,
	fetchFn: typeof fetch = fetch,
): Promise<{ accessToken: string; refreshToken: string; expiresIn: number }> {
	const grant = await requestTokenGrant(
		{ code, redirect_uri: config.redirectUri, grant_type: "authorization_code" },
		config,
		fetchFn,
		"wymiany kodu autoryzacyjnego",
	);
	if (!grant.refreshToken) {
		throw new AppError("YouTube: odpowiedź nie zawiera tokenu", 502);
	}
	return {
		accessToken: grant.accessToken,
		refreshToken: grant.refreshToken,
		expiresIn: grant.expiresIn,
	};
}

export async function refreshAccessToken(
	refreshToken: string,
	config: YoutubeConfig,
	fetchFn: typeof fetch = fetch,
): Promise<{ accessToken: string; expiresIn: number }> {
	const { accessToken, expiresIn } = await requestTokenGrant(
		{ refresh_token: refreshToken, grant_type: "refresh_token" },
		config,
		fetchFn,
		"odświeżania tokenu",
	);
	return { accessToken, expiresIn };
}

export async function fetchOwnChannel(
	accessToken: string,
	fetchFn: typeof fetch = fetch,
): Promise<{ id: string; title: string }> {
	const params = new URLSearchParams({ part: "snippet", mine: "true" });
	const res = await fetchFn(`${CHANNELS_ENDPOINT}?${params}`, {
		headers: { authorization: `Bearer ${accessToken}` },
	});
	if (!res.ok) throw youtubeError(res, "pobierania kanału");

	const data = (await res.json()) as {
		items?: Array<{ id?: string; snippet?: { title?: string } }>;
	};
	const channel = data.items?.[0];
	if (!channel?.id || !channel.snippet?.title) {
		throw new AppError("Konto YouTube nie ma skonfigurowanego kanału", 404);
	}
	return { id: channel.id, title: channel.snippet.title };
}

// --- OAuth state (CSRF protection) ---------------------------------------

/** Stan = `base64url(adminId.nonce).mac`, gdzie mac = HMAC nieskodowanego `adminId.nonce`. */
export async function createState(adminUserId: string, config: YoutubeConfig): Promise<string> {
	const nonce = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(16)));
	const inner = `${adminUserId}.${nonce}`;
	return `${textToBase64Url(inner)}.${await hmacSha256Base64Url(config.stateSecret, inner)}`;
}

export async function verifyState(
	state: string,
	config: YoutubeConfig,
): Promise<{ adminUserId: string } | null> {
	const dot = state.lastIndexOf(".");
	if (dot < 0) return null;

	let inner: string;
	try {
		inner = base64UrlToText(state.slice(0, dot));
	} catch {
		return null;
	}
	if (
		!constantTimeEqual(state.slice(dot + 1), await hmacSha256Base64Url(config.stateSecret, inner))
	) {
		return null;
	}

	const sep = inner.indexOf(".");
	if (sep < 0) return null;
	return { adminUserId: inner.slice(0, sep) };
}

// --- internals ------------------------------------------------------------

/**
 * Status 4xx z Google przechodzi jako nasz (admin widzi przyczynę w przekierowaniu
 * OAuth); awaria po stronie Google nie jest błędem użytkownika, więc wychodzi jako 502.
 */
export function youtubeError(res: Response, action: string): AppError {
	const status = res.status >= 400 && res.status < 500 ? res.status : 502;
	return new AppError(`YouTube: błąd podczas ${action}`, status as ContentfulStatusCode);
}
