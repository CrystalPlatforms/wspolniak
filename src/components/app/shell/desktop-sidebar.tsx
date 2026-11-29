// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconPhotoPlus, IconPlus } from "@tabler/icons-react";
import { Link, useLocation } from "@tanstack/react-router";
import { useAlbumsNewDot } from "@/components/app/albums/albums-seen";
import { useBootReveal } from "@/components/app/shell/boot-splash";
import { NAV_ITEMS } from "@/components/app/shell/nav-items";
import { useTheme } from "@/components/theme/theme-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function DesktopSidebar() {
	const location = useLocation();
	const { resolvedTheme } = useTheme();

	// Kropka „new" przy „Albumy" (#176): najnowszy album vs timestamp widzianych.
	const hasNewAlbums = useAlbumsNewDot();

	const logoSrc =
		resolvedTheme === "dark"
			? "/logos/WspolniakLogoTrans.webp"
			: "/logos/WspolniakLogoTransLIGHT.webp";

	const bootRevealed = useBootReveal();

	return (
		<aside
			className={cn(
				"hidden sm:flex sm:flex-col sm:fixed sm:left-0 sm:top-0 sm:bottom-0 sm:w-[220px] sm:bg-background sm:px-4 sm:py-4",
				bootRevealed && "boot-reveal-side",
			)}
		>
			<img src={logoSrc} alt="Wspólniak" className="mx-auto mb-6 h-48 w-auto" />

			<nav className="flex flex-1 flex-col gap-1 pl-2">
				{NAV_ITEMS.map((item) => {
					const isActive = item.exact
						? location.pathname === item.to
						: location.pathname.startsWith(item.to);
					const Icon = item.icon;

					return (
						<Link
							key={item.to}
							to={item.to}
							className={cn(
								"flex items-center gap-3 rounded-full px-3 py-3 text-lg font-medium transition-colors",
								isActive
									? "font-bold text-foreground"
									: "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
							)}
						>
							{isActive && item.iconActive ? (
								<item.iconActive className="size-6 shrink-0" />
							) : (
								<Icon className="size-6 shrink-0" fill="none" />
							)}
							<span>{item.label}</span>
							{item.to === "/app/albums" && hasNewAlbums && (
								<span aria-hidden="true" className="ml-auto size-2 rounded-full bg-primary" />
							)}
						</Link>
					);
				})}
			</nav>

			<div className="mt-6 flex flex-col gap-2 px-3">
				<Link to="/app/new-album">
					<Button variant="secondary" className="w-full rounded-full py-4 text-lg font-bold">
						<IconPhotoPlus className="mr-2 size-6" aria-hidden="true" />
						Nowy album
					</Button>
				</Link>
				<Link to="/app/new">
					<Button className="w-full rounded-full py-4 text-lg font-bold">
						<IconPlus className="mr-2 size-6" aria-hidden="true" />
						Nowy post
					</Button>
				</Link>
			</div>
		</aside>
	);
}
