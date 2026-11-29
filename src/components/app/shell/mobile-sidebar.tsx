// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconMenu2, IconPhotoPlus, IconPlus } from "@tabler/icons-react";
import { Link, useLocation } from "@tanstack/react-router";
import { useState } from "react";
import { useAlbumsNewDot } from "@/components/app/albums/albums-seen";
import { NAV_ITEMS } from "@/components/app/shell/nav-items";
import { useTheme } from "@/components/theme/theme-provider";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

// Hamburger (tylko mobile, sm:hidden) otwierający drawer animowany od lewej.
// Zawiera wszystkie pozycje jak desktop-sidebar + Nowy post.
export function MobileSidebar() {
	const [open, setOpen] = useState(false);
	const { pathname } = useLocation();
	const { resolvedTheme } = useTheme();
	// Kropka „new" przy „Albumy" (#176): najnowszy album vs timestamp widzianych.
	const hasNewAlbums = useAlbumsNewDot();
	const logoSrc =
		resolvedTheme === "dark"
			? "/logos/WspolniakLogoTrans.webp"
			: "/logos/WspolniakLogoTransLIGHT.webp";

	return (
		<Sheet open={open} onOpenChange={setOpen}>
			<SheetTrigger asChild>
				<button
					type="button"
					aria-label="Otwórz menu"
					className="rounded-md p-2 text-foreground transition-colors hover:bg-accent hover:text-accent-foreground sm:hidden"
				>
					<IconMenu2 className="h-12 w-12" aria-hidden="true" />
				</button>
			</SheetTrigger>
			<SheetContent side="left" hideClose className="w-[260px] gap-0 p-0 sm:max-w-[260px]">
				<SheetHeader className="border-b border-border">
					<SheetTitle className="sr-only">Wspólniak</SheetTitle>
					<img src={logoSrc} alt="Wspólniak" className="mx-auto h-32 w-auto" />
				</SheetHeader>

				<nav className="flex flex-1 flex-col gap-1 p-4">
					{NAV_ITEMS.map((item) => {
						const isActive = item.exact ? pathname === item.to : pathname.startsWith(item.to);
						const Icon = item.icon;
						return (
							<Link
								key={item.to}
								to={item.to}
								onClick={() => setOpen(false)}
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

				<div className="flex flex-col gap-2 border-t border-border p-4">
					<Link to="/app/new-album" onClick={() => setOpen(false)}>
						<Button variant="secondary" className="w-full rounded-full py-4 text-lg font-bold">
							<IconPhotoPlus className="mr-2 size-6" aria-hidden="true" />
							Nowy album
						</Button>
					</Link>
					<Link to="/app/new" onClick={() => setOpen(false)}>
						<Button className="w-full rounded-full py-4 text-lg font-bold">
							<IconPlus className="mr-2 size-6" aria-hidden="true" />
							Nowy post
						</Button>
					</Link>
				</div>
			</SheetContent>
		</Sheet>
	);
}
