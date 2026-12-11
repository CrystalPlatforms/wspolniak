// SPDX-License-Identifier: AGPL-3.0-or-later

/** Tyle dni żyje sesja od momentu logowania — wspólny sufit ciasteczka i rekordu. */
export const SESSION_MAX_AGE_DAYS = 365;

/** Tyle dni bezczynności (bez toucha lastActiveAt) zabija sesję — „cokolwiek pierwsze" z wiekiem maksymalnym. */
export const SESSION_INACTIVITY_DAYS = 60;

/** Aktywność (lastActiveAt) zapisywana najwyżej raz na taki interwał — throttle na sesję. */
export const SESSION_ACTIVITY_THROTTLE_MS = 60_000;
