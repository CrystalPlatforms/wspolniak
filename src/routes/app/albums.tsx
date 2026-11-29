// SPDX-License-Identifier: AGPL-3.0-or-later
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useEffect } from "react";
import { markAlbumsSeen } from "@/components/app/albums/albums-seen";

/**
 * Layout trasy `/app/albums` — dzieci (lista, szczegół albumu) montują się
 * wyłącznie przez `<Outlet />`; rodzic bez niego nie renderuje żadnej z podstron.
 */
export const Route = createFileRoute("/app/albums")({
	component: AlbumsLayout,
});

function AlbumsLayout() {
	useEffect(() => {
		markAlbumsSeen();
	}, []);
	return <Outlet />;
}
