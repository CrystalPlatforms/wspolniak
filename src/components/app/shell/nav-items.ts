// SPDX-License-Identifier: AGPL-3.0-or-later

import {
	IconBookmark,
	IconBookmarkFilled,
	IconCalendar,
	IconCalendarFilled,
	IconChartPie3,
	IconChartPie3Filled,
	IconHome,
	IconHomeFilled,
	IconPhoto,
	IconPhotoFilled,
	IconSearch,
	IconSearchFilled,
} from "@tabler/icons-react";
import type { ComponentType } from "react";

/** Stabilne identyfikatory pozycji nawigacji — klucze podzbiorów (pasek mobile). */
export type NavKey = "feed" | "library" | "albums" | "calendar" | "search" | "stats";

export interface NavItem {
	/** Stabilny klucz pozycji — identyfikator dla podzbiorów nawigacji (pasek mobile). */
	key: NavKey;
	to: string;
	icon: ComponentType<{ className?: string; fill?: string }>;
	/** Wariant wypełniony (kategoria Filled Tablera) — renderowany gdy pozycja aktywna. */
	iconActive?: ComponentType<{ className?: string }>;
	label: string;
	exact?: boolean;
}

/** Jedno źródło prawdy dla desktop-sidebar, mobile-sidebar i paska mobile. */
export const NAV_ITEMS: NavItem[] = [
	// Aktywna pozycja ma wariant Filled (reviza usera: wypełnione ikony nawigacji).
	{
		key: "feed",
		to: "/app",
		icon: IconHome,
		iconActive: IconHomeFilled,
		label: "Feed",
		exact: true,
	},
	{
		key: "library",
		to: "/app/lib",
		icon: IconBookmark,
		iconActive: IconBookmarkFilled,
		label: "Biblioteka",
	},
	// Albumy (#170): sekcja zbiorów rodzinnych; aktywna = wypełniona ramka zdjęcia.
	{
		key: "albums",
		to: "/app/albums",
		icon: IconPhoto,
		iconActive: IconPhotoFilled,
		label: "Albumy",
	},
	{
		key: "calendar",
		to: "/app/calendar",
		icon: IconCalendar,
		iconActive: IconCalendarFilled,
		label: "Kalendarz",
	},
	// Wyszukiwarka: pełne szukanie po archiwum (posty, komentarze, albumy).
	{
		key: "search",
		to: "/app/search",
		icon: IconSearch,
		iconActive: IconSearchFilled,
		label: "Wyszukiwarka",
	},
	// Statystyki: ChartBar nie ma wariantu Filled — glyph podmieniony na ChartPie (reviza usera).
	{
		key: "stats",
		to: "/app/stats",
		icon: IconChartPie3,
		iconActive: IconChartPie3Filled,
		label: "Statystyki",
	},
	// Ustawienia przeniesione do nagłówka feeda (ikona Cog obok „Witaj", reviza usera).
];

/** Pozycja po stabilnym kluczu — podzbiory nawigacji czerpią ikonę/etykietę/adres stąd. */
export function navItem(key: NavKey): NavItem {
	const item = NAV_ITEMS.find((candidate) => candidate.key === key);
	if (!item) throw new Error(`NAV_ITEMS nie zawiera pozycji o kluczu „${key}"`);
	return item;
}
