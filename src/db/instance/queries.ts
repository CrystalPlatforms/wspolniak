// SPDX-License-Identifier: AGPL-3.0-or-later
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { eq } from "drizzle-orm";
import { firstRow, requireRow } from "@/db/rows";
import { getDb } from "@/db/setup";
import { DEFAULT_MAINTENANCE_CONFIG } from "./defaults";
import type { MaintenanceUpdate } from "./schema";
import { instanceConfig } from "./table";

type InstanceConfig = InferSelectModel<typeof instanceConfig>;

/** Jedyny wiersz konfiguracji instancji — null, dopóki setup nie został ukończony. */
async function getInstanceConfig(): Promise<InstanceConfig | null> {
	return firstRow(await getDb().select().from(instanceConfig).limit(1));
}

/** Zapis jedynego wiersza konfiguracji; jego brak to niezainicjowana instancja, nie „nie znaleziono". */
async function updateInstanceConfig(set: Partial<InferInsertModel<typeof instanceConfig>>) {
	const rows = await getDb().update(instanceConfig).set(set).returning({ id: instanceConfig.id });

	requireRow(rows, "instance_config");
}

export async function getShareCode(): Promise<string | null> {
	return (await getInstanceConfig())?.shareCode ?? null;
}

export async function setShareCode(code: string): Promise<void> {
	await updateInstanceConfig({ shareCode: code });
}

export async function isSetupCompleted(): Promise<boolean> {
	const rows = await getDb()
		.select()
		.from(instanceConfig)
		.where(eq(instanceConfig.setupCompleted, true));
	return rows.length > 0;
}

export async function completeSetup(familyName: string) {
	const rows = await getDb()
		.insert(instanceConfig)
		.values({ id: crypto.randomUUID(), familyName, setupCompleted: true })
		.returning();

	return requireRow(rows, "completeSetup");
}

export interface MaintenanceConfig {
	enabled: boolean;
	message: string;
	subtitle: string;
	icon: string;
}

const MAINTENANCE_CACHE_TTL_MS = 60_000;
let maintenanceCache: { data: MaintenanceConfig; expiresAt: number } | null = null;

export function invalidateMaintenanceCache(): void {
	maintenanceCache = null;
}

export async function getMaintenanceConfig(): Promise<MaintenanceConfig> {
	if (maintenanceCache && maintenanceCache.expiresAt > Date.now()) {
		return maintenanceCache.data;
	}
	const config = await getInstanceConfig();
	const result: MaintenanceConfig = {
		enabled: config?.maintenanceMode ?? DEFAULT_MAINTENANCE_CONFIG.enabled,
		message: config?.maintenanceMessage ?? DEFAULT_MAINTENANCE_CONFIG.message,
		subtitle: config?.maintenanceSubtitle ?? DEFAULT_MAINTENANCE_CONFIG.subtitle,
		icon: config?.maintenanceIcon ?? DEFAULT_MAINTENANCE_CONFIG.icon,
	};
	maintenanceCache = { data: result, expiresAt: Date.now() + MAINTENANCE_CACHE_TTL_MS };
	return result;
}

export async function updateMaintenance(input: MaintenanceUpdate): Promise<void> {
	const set: Partial<InferInsertModel<typeof instanceConfig>> = {};
	if (input.enabled !== undefined) set.maintenanceMode = input.enabled;
	if (input.message !== undefined) set.maintenanceMessage = input.message;
	if (input.subtitle !== undefined) set.maintenanceSubtitle = input.subtitle;
	if (input.icon !== undefined) set.maintenanceIcon = input.icon;

	if (Object.keys(set).length > 0) {
		await updateInstanceConfig(set);
	}
	invalidateMaintenanceCache();
}

// --- YouTube connection ------------------------------------------------------
// Samo przechowywanie: refresh token leży tu jako zaszyfrowany blob, a deszyfrowanie
// żyje wyłącznie w `core/youtube`.

export interface YoutubeConnection {
	connected: boolean;
	channelId: string | null;
	channelTitle: string | null;
	connectedAt: Date | null;
	connectedBy: string | null;
}

interface YoutubeConnectionInput {
	channelId: string;
	channelTitle: string;
	encryptedRefreshToken: string;
	connectedBy: string;
}

export async function getYoutubeConnection(): Promise<YoutubeConnection> {
	const config = await getInstanceConfig();
	return {
		connected: Boolean(config?.youtubeChannelId),
		channelId: config?.youtubeChannelId ?? null,
		channelTitle: config?.youtubeChannelTitle ?? null,
		connectedAt: config?.youtubeConnectedAt ?? null,
		connectedBy: config?.youtubeConnectedBy ?? null,
	};
}

interface YoutubeRefreshTokenRow {
	encryptedRefreshToken: string;
	channelId: string;
}

/** Zaszyfrowany refresh token + channelId do rozszyfrowania w `core/youtube`; null = brak połączenia. */
export async function getYoutubeRefreshToken(): Promise<YoutubeRefreshTokenRow | null> {
	const config = await getInstanceConfig();
	if (!config?.youtubeRefreshToken || !config.youtubeChannelId) return null;
	return {
		encryptedRefreshToken: config.youtubeRefreshToken,
		channelId: config.youtubeChannelId,
	};
}

export async function setYoutubeConnection(input: YoutubeConnectionInput): Promise<void> {
	await updateInstanceConfig({
		youtubeChannelId: input.channelId,
		youtubeChannelTitle: input.channelTitle,
		youtubeRefreshToken: input.encryptedRefreshToken,
		youtubeConnectedAt: new Date(),
		youtubeConnectedBy: input.connectedBy,
	});
}

export async function clearYoutubeConnection(): Promise<void> {
	await updateInstanceConfig({
		youtubeChannelId: null,
		youtubeChannelTitle: null,
		youtubeRefreshToken: null,
		youtubeConnectedAt: null,
		youtubeConnectedBy: null,
	});
}
