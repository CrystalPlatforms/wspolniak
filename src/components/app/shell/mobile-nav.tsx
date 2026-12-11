// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconPlus } from "@tabler/icons-react";
import { Link, useLocation } from "@tanstack/react-router";
import { useBootReveal } from "@/components/app/shell/boot-splash";
import { MobileSidebar } from "@/components/app/shell/mobile-sidebar";
import { type NavItem, navItem } from "@/components/app/shell/nav-items";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Etykieta pozycji paska: niewidoczna pogrubiona kopia tekstu rezerwuje
 * szerokość, więc podświetlenie aktywnej pozycji (font-bold dziedziczone
 * z Linka) nie zmienia szerokości etykiety i nie rozsuwa sąsiednich
 * przycisków przy justify-around.
 */
function NavLabel({ label }: { label: string }) {
	return (
		<span className="grid justify-items-center text-xs text-muted-foreground">
			<span aria-hidden="true" className="invisible col-start-1 row-start-1 font-bold">
				{label}
			</span>
			<span className="col-start-1 row-start-1">{label}</span>
		</span>
	);
}

/** Pozycja paska z NAV_ITEMS: ikona/etykieta/adres z jednego źródła prawdy. */
function NavEntry({ item, active }: { item: NavItem; active: boolean }) {
	const Icon = item.icon;
	const IconActive = item.iconActive;
	return (
		<Link
			to={item.to}
			className={cn("flex flex-col items-center gap-1.5 rounded-md p-1.5", active && "font-bold")}
		>
			{active && IconActive ? (
				<IconActive className="h-6 w-6 text-foreground" aria-hidden="true" />
			) : (
				<Icon className="h-6 w-6 text-foreground" aria-hidden="true" />
			)}
			<NavLabel label={item.label} />
		</Link>
	);
}

/**
 * Dolny pasek mobile (reviza #245): hamburger, Feed, Dodaj i Albumy — Albumy
 * zajęły miejsce po czacie. Aktywna pozycja ma wariant Filled (jak w sidebarze).
 */
export function MobileNav() {
	const { pathname } = useLocation();
	const bootRevealed = useBootReveal();
	const isActive = (item: NavItem) =>
		item.exact ? pathname === item.to : pathname.startsWith(item.to);

	return (
		<nav
			className={cn(
				"fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background pb-safe sm:hidden",
				bootRevealed && "boot-reveal-up",
			)}
		>
			<div className="flex items-center justify-around px-2 py-3">
				<MobileSidebar />

				<NavEntry item={navItem("feed")} active={isActive(navItem("feed"))} />

				<Link to="/app/new" className="flex flex-col items-center gap-1.5">
					<Button size="lg" className="h-14 w-14 rounded-full px-0">
						{/* size-* omija nadpisanie [&_svg]:size-4 z Buttona (h-12 nie działało). */}
						<IconPlus className="size-12" aria-hidden="true" />
					</Button>
					<NavLabel label="Dodaj" />
				</Link>

				<NavEntry item={navItem("albums")} active={isActive(navItem("albums"))} />
			</div>
		</nav>
	);
}
