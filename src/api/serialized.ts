// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Typ serwera widziany po JSON: `Date` staje się stringiem ISO, reszta bez zmian.
 * Odpowiedzi Hono (`c.json`) i server functions (RPC) serializują tak samo.
 */
export type Serialized<T> = T extends Date
	? string
	: T extends readonly (infer U)[]
		? Serialized<U>[]
		: T extends object
			? { [K in keyof T]: Serialized<T[K]> }
			: T;
