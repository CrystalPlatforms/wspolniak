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

export interface NavItem {
	to: string;
	icon: ComponentType<{ className?: string; fill?: string }>;
	/** Wariant wypełniony (kategoria Filled Tablera) — renderowany gdy pozycja aktywna. */
	iconActive?: ComponentType<{ className?: string }>;
	label: string;
	exact?: boolean;
}

/** Jedno źródło prawdy dla desktop-sidebar i mobile-sidebar. */
export const NAV_ITEMS: NavItem[] = [
	// Aktywna pozycja ma wariant Filled (reviza usera: wypełnione ikony nawigacji).
	{ to: "/app", icon: IconHome, iconActive: IconHomeFilled, label: "Feed", exact: true },
	{ to: "/app/lib", icon: IconBookmark, iconActive: IconBookmarkFilled, label: "Biblioteka" },
	// Albumy (#170): sekcja zbiorów rodzinnych; aktywna = wypełniona ramka zdjęcia.
	{ to: "/app/albums", icon: IconPhoto, iconActive: IconPhotoFilled, label: "Albumy" },
	{ to: "/app/calendar", icon: IconCalendar, iconActive: IconCalendarFilled, label: "Kalendarz" },
	// Wyszukiwarka: pełne szukanie po archiwum (posty, komentarze, albumy).
	{ to: "/app/search", icon: IconSearch, iconActive: IconSearchFilled, label: "Wyszukiwarka" },
	// Statystyki: ChartBar nie ma wariantu Filled — glyph podmieniony na ChartPie (reviza usera).
	{ to: "/app/stats", icon: IconChartPie3, iconActive: IconChartPie3Filled, label: "Statystyki" },
	// Ustawienia przeniesione do nagłówka feeda (ikona Cog obok „Witaj", reviza usera).
];
