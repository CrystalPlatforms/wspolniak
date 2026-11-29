// SPDX-License-Identifier: AGPL-3.0-or-later

/** Doba w milisekundach — wspólne dla arytmetyki kalendarza i okien statystyk. */
export const MS_PER_DAY = 86_400_000;

/**
 * Początek dnia UTC dla danego momentu. Limity dzienne (posty, wideo) liczą
 * okno od tej granicy: na Cloudflare Workers runtime i tak działa w UTC, ale
 * jawny UTC jest poprawny niezależnie od środowiska (testy, preview).
 */
export function utcDayStart(date: Date): Date {
	return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}
