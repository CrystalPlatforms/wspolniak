// SPDX-License-Identifier: AGPL-3.0-or-later

export type NetworkErrorType =
	| "offline"
	| "timeout"
	| "unauthorized"
	| "client_error"
	| "server_error"
	| "abort"
	| "unknown";

const TIMEOUT_STATUSES = new Set([408, 504]);
const UNAUTHORIZED_STATUSES = new Set([401, 403]);
const SERVER_ERROR_RANGE = { min: 500, max: 599 } as const;
const MAX_RETRY_ATTEMPTS = 3;

function getStatus(error: Error): number | undefined {
	return (error as Error & { status?: number }).status;
}

export function classifyError(error: Error): NetworkErrorType {
	if (error instanceof DOMException && error.name === "AbortError") return "abort";
	if (error instanceof TypeError && error.message === "Failed to fetch") return "offline";

	const status = getStatus(error);
	if (status === 0) return "offline";
	if (status === undefined) return "unknown";
	if (TIMEOUT_STATUSES.has(status)) return "timeout";
	if (UNAUTHORIZED_STATUSES.has(status)) return "unauthorized";
	if (status >= 400 && status < 500) return "client_error";
	if (status >= SERVER_ERROR_RANGE.min && status <= SERVER_ERROR_RANGE.max) return "server_error";
	return "unknown";
}

const RETRYABLE_TYPES = new Set<NetworkErrorType>(["offline", "timeout", "server_error"]);

export function shouldRetry(error: Error, attempt: number): boolean {
	if (attempt >= MAX_RETRY_ATTEMPTS) return false;
	return RETRYABLE_TYPES.has(classifyError(error));
}
