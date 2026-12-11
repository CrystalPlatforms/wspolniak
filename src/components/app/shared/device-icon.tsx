// SPDX-License-Identifier: AGPL-3.0-or-later
import {
	IconDeviceDesktop,
	IconDeviceMobile,
	IconDeviceTablet,
	IconDeviceUnknown,
	type TablerIcon,
} from "@tabler/icons-react";
import { type DeviceKind, deviceKindFromLabel } from "@/lib/device-label";
import { cn } from "@/lib/utils";

const DEVICE_ICON_BY_KIND: Record<DeviceKind, TablerIcon> = {
	phone: IconDeviceMobile,
	tablet: IconDeviceTablet,
	computer: IconDeviceDesktop,
	unknown: IconDeviceUnknown,
};

/** Ikona urządzenia dla etykiety „system · przeglądarka" (rejestr sesji, #261/#262). */
export function DeviceIcon({ label, className }: { label: string; className?: string }) {
	const ActiveIcon = DEVICE_ICON_BY_KIND[deviceKindFromLabel(label)];
	return (
		<ActiveIcon className={cn("shrink-0 text-muted-foreground", className)} aria-hidden="true" />
	);
}
