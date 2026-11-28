// SPDX-License-Identifier: AGPL-3.0-or-later
import type { ContentfulStatusCode } from "hono/utils/http-status";

/**
 * Błąd przewidziany przez system (walidacja, brak zasobu, brak uprawnień, limit).
 * Usługi i endpointy go rzucają; na odpowiedź HTTP zamienia go w jednym miejscu
 * `createHono()` (hono/factory.ts). `details` trafia do ciała odpowiedzi bez zmian.
 */
export class AppError extends Error {
	constructor(
		message: string,
		public status: ContentfulStatusCode,
		public details?: unknown,
	) {
		super(message);
		this.name = "AppError";
	}
}

/**
 * Wynik operacji narusza założenie kodu (np. INSERT … RETURNING bez wiersza).
 * Nie jest to błąd użytkownika: propaguje do globalnego handlera, który loguje
 * przyczynę i odpowiada ogólnym 500 — szczegóły nie trafiają do klienta.
 */
export class UnexpectedResultError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "UnexpectedResultError";
	}
}
