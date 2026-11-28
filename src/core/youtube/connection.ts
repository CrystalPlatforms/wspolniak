// SPDX-License-Identifier: AGPL-3.0-or-later
import { AppError } from "@/core/errors";
import { getYoutubeRefreshToken } from "@/db/instance";
import { decryptRefreshToken, importEncryptionKey } from "./crypto";
import { refreshAccessToken, type YoutubeConfig } from "./oauth";
import { deleteVideo } from "./videos";

/** Konfiguracja YouTube z env — null oznacza instancję bez YouTube („nie skonfigurowano"). */
export function youtubeConfig(env: Env): { config: YoutubeConfig; encryptionKey: string } | null {
	const origin = env.APP_URL;
	const clientId = env.YOUTUBE_CLIENT_ID;
	const clientSecret = env.YOUTUBE_CLIENT_SECRET;
	const encryptionKey = env.YOUTUBE_TOKEN_ENCRYPTION_KEY;
	if (!origin || !clientId || !clientSecret || !encryptionKey) {
		return null;
	}
	return {
		encryptionKey,
		config: {
			clientId,
			clientSecret,
			redirectUri: env.YOUTUBE_REDIRECT_URI ?? `${origin}/api/video/oauth/callback`,
			// SESSION_SECRET already signs session cookies; reuse it to sign the OAuth
			// state (CSRF). Token encryption uses YOUTUBE_TOKEN_ENCRYPTION_KEY separately.
			stateSecret: env.SESSION_SECRET,
		},
	};
}

const TOKEN_MARGIN_MS = 60_000;

interface CachedAccessToken {
	accessToken: string;
	expiresAt: number;
}

/** Cache per izolat Workera (każdy chunk uploadu to osobny request). Klucz to zaszyfrowany
 * refresh token z bazy — reconnect kanału daje nowy szyfrogram, więc stary access token
 * nigdy nie zostanie użyty wobec innego kanału. */
let cachedToken: { refreshToken: string; token: CachedAccessToken } | null = null;

/** Access token instancji na wywołania do YouTube; odświeżany z refresh tokenu co najwyżej
 * raz na `expiresIn` minus margines. 503, gdy YouTube nie jest skonfigurowane albo kanał
 * nie jest połączony. */
export async function youtubeAccessToken(env: Env): Promise<string> {
	const cfg = youtubeConfig(env);
	if (!cfg) throw new AppError("YouTube nie jest skonfigurowane", 503);

	const tokenRow = await getYoutubeRefreshToken();
	if (!tokenRow) throw new AppError("Najpierw połącz kanał YouTube", 503);

	const cached =
		cachedToken?.refreshToken === tokenRow.encryptedRefreshToken ? cachedToken.token : null;
	if (cached && cached.expiresAt > Date.now()) return cached.accessToken;

	const encryptionKey = await importEncryptionKey(cfg.encryptionKey);
	const refreshToken = await decryptRefreshToken(tokenRow.encryptedRefreshToken, encryptionKey);
	const { accessToken, expiresIn } = await refreshAccessToken(refreshToken, cfg.config);
	cachedToken = {
		refreshToken: tokenRow.encryptedRefreshToken,
		token: { accessToken, expiresAt: Date.now() + expiresIn * 1000 - TOKEN_MARGIN_MS },
	};
	return accessToken;
}

/**
 * Usuwa klip z YouTube w tle — jedyna droga usuwania w aplikacji (usuwanie z edycji
 * i kaskada usuwania posta). Błąd YouTube ląduje wyłącznie w logu: żądanie, które go
 * wywołało, nigdy z tej przyczyny nie pada (#197), a resztki zostają unlisted.
 */
export function deleteYoutubeVideoInBackground(
	ctx: { waitUntil: (promise: Promise<unknown>) => void },
	env: Env,
	youtubeVideoId: string,
): void {
	ctx.waitUntil(
		(async () => {
			if (!youtubeConfig(env)) {
				// biome-ignore lint/suspicious/noConsole: log w Workerze — bez tego utrata delete jest niewidoczna
				console.warn("[video] YouTube delete skipped — not configured:", youtubeVideoId);
				return;
			}
			try {
				const accessToken = await youtubeAccessToken(env);
				await deleteVideo(youtubeVideoId, accessToken);
			} catch (e) {
				// biome-ignore lint/suspicious/noConsole: jedyny ślad po nieudanym delete — wymóg AC #197
				console.error(
					"[video] YouTube delete failed (leftover stays unlisted):",
					youtubeVideoId,
					e,
				);
			}
		})(),
	);
}
