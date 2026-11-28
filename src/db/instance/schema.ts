// SPDX-License-Identifier: AGPL-3.0-or-later
import { z } from "zod";

// #166 + rewizja usera (2026-08-24): kod /share wyłącznie cyfrowy, 4–20 znaków —
// rodzina wpisuje krótkie kody; brute-force trzymają limity 5/min/IP na API share.
export const shareCodeSchema = z.object({
	code: z
		.string("Code is required")
		.trim()
		.min(1, "Code is required")
		.regex(/^\d{4,20}$/, "Share code must be 4-20 digits"),
});

// Kod spoza textarea (np. liczba) ma się zachować jak brak kodu — "Invalid code", nie błąd walidacji.
const submittedCode = () => z.string().optional().catch(undefined);

export const shareVerifySchema = z.object({
	code: submittedCode(),
});

export const shareLoginSchema = shareVerifySchema.extend({
	memberId: z.string().optional(),
});

export const MAINTENANCE_MESSAGE_MAX_LENGTH = 200;
export const MAINTENANCE_SUBTITLE_MAX_LENGTH = 100;
const MAINTENANCE_ICON_MAX_LENGTH = 50;

const maintenanceText = (label: string, max: number) =>
	z
		.string()
		.trim()
		.max(max, `${label} max ${max} characters`)
		.transform((value) => value || undefined)
		.optional();

// Kontrakt formularza admina: pusty tekst i nieboolowskie `enabled` to „bez zmian”, nie błąd.
export const maintenanceUpdateSchema = z.object({
	enabled: z.boolean().optional().catch(undefined),
	message: maintenanceText("Message", MAINTENANCE_MESSAGE_MAX_LENGTH),
	subtitle: maintenanceText("Subtitle", MAINTENANCE_SUBTITLE_MAX_LENGTH),
	icon: maintenanceText("Icon", MAINTENANCE_ICON_MAX_LENGTH),
});

export type MaintenanceUpdate = z.infer<typeof maintenanceUpdateSchema>;

export type ShareLoginRequest = z.infer<typeof shareLoginSchema>;
