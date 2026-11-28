// SPDX-License-Identifier: AGPL-3.0-or-later

/** Domyślny tryb awaryjny: serwer stosuje go dla pustych kolumn, panel admina
 *  jako stan początkowy formularza, zanim przyjdzie odpowiedź z API. */
export const DEFAULT_MAINTENANCE_CONFIG = {
	enabled: false,
	message: "Wspólniak jest w trakcie naprawy",
	subtitle: "Wróć za chwilę",
	icon: "alert-triangle",
} as const;
