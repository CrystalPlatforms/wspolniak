// SPDX-License-Identifier: AGPL-3.0-or-later

export { DEFAULT_MAINTENANCE_CONFIG } from "./defaults";
export type {
	MaintenanceConfig,
	MaintenanceUpdate,
	YoutubeConnection,
	YoutubeConnectionInput,
	YoutubeRefreshTokenRow,
} from "./queries";
export {
	clearYoutubeConnection,
	completeSetup,
	getMaintenanceConfig,
	getShareCode,
	getYoutubeConnection,
	getYoutubeRefreshToken,
	invalidateMaintenanceCache,
	isSetupCompleted,
	setShareCode,
	setYoutubeConnection,
	updateMaintenance,
} from "./queries";
export {
	maintenanceUpdateSchema,
	type ShareCodeRequest,
	type ShareLoginRequest,
	type ShareVerifyRequest,
	shareCodeSchema,
	shareLoginSchema,
	shareVerifySchema,
} from "./schema";
export { instanceConfig } from "./table";
