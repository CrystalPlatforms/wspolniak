// SPDX-License-Identifier: AGPL-3.0-or-later
import type { z } from "zod";
import { AppError } from "@/core/errors";

export function forbidden(message = "Forbidden"): AppError {
	return new AppError(message, 403);
}

/** Rozwiązuje `value`; brak wyniku (null/undefined) oznacza 404. */
export async function orNotFound<T>(
	value: T | null | undefined | Promise<T | null | undefined>,
	message = "Not found",
): Promise<T> {
	const resolved = await value;
	if (resolved === null || resolved === undefined) {
		throw new AppError(message, 404);
	}
	return resolved;
}

interface JsonBody {
	req: { json(): Promise<unknown> };
}

export interface ParseJsonOptions {
	/** Stały komunikat `error` zamiast „Validation failed” (wtedy bez `details`). */
	error?: string;
	/** `error` = treść pierwszego problemu Zod, dla formularzy pokazujących ją użytkownikowi. */
	firstIssue?: boolean;
}

/** Body żądania zwalidowane schematem Zod; nieprawidłowe — także uszkodzony JSON — to 400. */
export async function parseJson<S extends z.ZodType>(
	c: JsonBody,
	schema: S,
	options: ParseJsonOptions = {},
): Promise<z.output<S>> {
	const body: unknown = await c.req.json().catch(() => null);
	const result = schema.safeParse(body);
	if (result.success) return result.data;

	if (options.firstIssue) {
		throw new AppError(result.error.issues[0]?.message ?? "Nieprawidłowe dane", 400);
	}
	if (options.error) {
		throw new AppError(options.error, 400);
	}
	throw new AppError("Validation failed", 400, result.error.flatten());
}
