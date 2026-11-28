// SPDX-License-Identifier: AGPL-3.0-or-later
import { UnexpectedResultError } from "@/core/errors";

/**
 * Odczyt wierszy z wyniku zapytania — jedno miejsce na dwie umowy:
 * brak wiersza to albo „rekord nie istnieje" (`firstRow`), albo awaria (`requireRow`).
 */

/** Pierwszy wiersz albo null, gdy zapytanie nic nie zwróciło. */
export function firstRow<T>(rows: readonly T[]): T | null {
	return rows[0] ?? null;
}

/** Wiersz, jaki mutacja z `RETURNING` musi zwrócić — jego brak oznacza awarię, nie „nie znaleziono". */
export function requireRow<T>(rows: readonly T[], operation: string): T {
	const row = rows[0];
	if (!row) throw new UnexpectedResultError(`${operation}: query returned no row`);
	return row;
}
