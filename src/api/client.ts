// SPDX-License-Identifier: AGPL-3.0-or-later

/** Odpowiedź błędna (4xx/5xx) z API: status HTTP i komunikat z ciała `{ error, details? }`. */
export class ApiError extends Error {
	constructor(
		public status: number,
		message: string,
		public details?: unknown,
	) {
		super(message);
		this.name = "ApiError";
	}
}

const JSON_HEADERS = { "Content-Type": "application/json" };

/** Odpowiedź błędną (4xx/5xx) zamienia na `ApiError`; ciało bez `{ error }` daje komunikat generyczny. */
export async function apiErrorFromResponse(response: Response): Promise<ApiError> {
	const payload = (await response.json().catch(() => null)) as {
		error?: unknown;
		details?: unknown;
	} | null;
	return new ApiError(
		response.status,
		typeof payload?.error === "string" ? payload.error : `Błąd serwera (${response.status})`,
		payload?.details,
	);
}

/** Wywołanie z własnym `init` (FormData, strumień, własne nagłówki); błędy jak w `api.*`. */
export async function apiRequest<T>(url: string, init: RequestInit = {}): Promise<T> {
	const response = await fetch(url, init);
	if (!response.ok) {
		throw await apiErrorFromResponse(response);
	}
	return response.json() as Promise<T>;
}

function jsonRequest<T>(method: string, url: string, body?: unknown): Promise<T> {
	return apiRequest<T>(url, {
		method,
		...(body === undefined ? {} : { headers: JSON_HEADERS, body: JSON.stringify(body) }),
	});
}

export const api = {
	get: <T>(url: string) => jsonRequest<T>("GET", url),
	post: <T>(url: string, body?: unknown) => jsonRequest<T>("POST", url, body),
	patch: <T>(url: string, body?: unknown) => jsonRequest<T>("PATCH", url, body),
	put: <T>(url: string, body?: unknown) => jsonRequest<T>("PUT", url, body),
	delete: <T>(url: string) => jsonRequest<T>("DELETE", url),
};

/** Komunikat po polsku dla nieudanego wywołania: brak uprawnień (403) → `forbidden`, reszta → `fallback`. */
export function apiErrorMessage(
	error: unknown,
	messages: { forbidden: string; fallback: string },
): string {
	if (error instanceof ApiError && error.status === 403) return messages.forbidden;
	return messages.fallback;
}
