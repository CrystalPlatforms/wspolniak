// SPDX-License-Identifier: AGPL-3.0-or-later
import { createFileRoute, Outlet, useMatches, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { loadAppBootstrap, useAppBootstrap } from "@/components/app/shell/app-bootstrap";
import { BootSplash } from "@/components/app/shell/boot-splash";
import { DesktopSidebar } from "@/components/app/shell/desktop-sidebar";
import { MobileNav } from "@/components/app/shell/mobile-nav";
import {
	MaintenanceOverlay,
	shouldShowMaintenanceOverlay,
} from "@/components/maintenance/maintenance-overlay";
import { PwaShell } from "@/components/pwa/pwa-shell";
import { ScreenSkeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/app")({
	// Bootstrap (sesja/maintenance) get-or-fetch z query cache: sieć tylko
	// przy pierwszym wejściu, każda kolejna nawigacja czyta cache (microtask).
	beforeLoad: async ({ context }) => loadAppBootstrap(context),
	// Layout /app nigdy nie jest zastępowany pendingem — ładowanie podstron
	// pokazuje się w <Outlet> (obszar treści), nawigacja zostaje interaktywna.
	pendingMs: Number.POSITIVE_INFINITY,
	component: AppLayout,
});

/** Trasy renderowane z paskiem narzędzi kompozytora nad dolną nawigacją. */
const COMPOSER_TOOLBAR_ROUTE_IDS = new Set(["/app/new", "/app/new-album", "/app/post/$id_/edit"]);

function AppLayout() {
	const navigate = useNavigate();
	const matches = useMatches();
	const composerToolbar = matches.some((m) => COMPOSER_TOOLBAR_ROUTE_IDS.has(m.routeId));
	const { session, maintenance, isPending } = useAppBootstrap();

	// Live redirect: background refresh wykrył wygasłą sesję w trakcie sesji.
	useEffect(() => {
		if (!isPending && session === null) {
			void navigate({ to: "/", replace: true });
		}
	}, [isPending, session, navigate]);

	if (isPending || !session || !maintenance) {
		return <ScreenSkeleton />;
	}

	if (shouldShowMaintenanceOverlay(maintenance, session.role)) {
		return (
			<MaintenanceOverlay
				message={maintenance.message}
				subtitle={maintenance.subtitle}
				icon={maintenance.icon}
			/>
		);
	}

	return (
		<>
			{/* Splash (reviza): montowany w /app — sesja SSR zna imię usera, więc
			    splash od pierwszej klatki z „Witaj <name>"; znika w chwili hydratacji.
			    Ekran Loadera niżej to ścieżka bez SSR-cache. */}
			<BootSplash name={session.name} />
			<PwaShell>
				<DesktopSidebar />
				<main className="sm:ml-[240px]">
					{/* Wspólna obudowa stron /app: szerokość i tło stron oraz odstęp
					    pod dolną nawigacją. Trasy z paskiem kompozytora (nowy post/album,
					    edycja posta) potrzebują wyższego odstępu (pb-50). */}
					{/* Szerokość strony decyduje per trasa (statystyki/albumy pełną szerokością,
					    feed/kalendarz wąskim łukiem 2xl) — obudowa daje tylko padding i tło. */}
					<div
						className={cn(
							"bg-background px-4 py-6",
							composerToolbar ? "pb-50 sm:pb-6" : "pb-28 sm:pb-6",
						)}
					>
						<Outlet />
					</div>
				</main>
				<MobileNav />
			</PwaShell>
		</>
	);
}
