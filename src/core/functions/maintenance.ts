// SPDX-License-Identifier: AGPL-3.0-or-later
import { createServerFn } from "@tanstack/react-start";

export const getMaintenanceState = createServerFn({ method: "GET" }).handler(async () => {
	const { getMaintenanceConfig } = await import("@/db/instance/queries");
	return getMaintenanceConfig();
});
