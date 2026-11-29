// SPDX-License-Identifier: AGPL-3.0-or-later
import { createFileRoute } from "@tanstack/react-router";
import { AlbumsList } from "@/components/app/albums/albums-list";

export const Route = createFileRoute("/app/albums/")({
	component: AlbumsPage,
});

function AlbumsPage() {
	return <AlbumsList />;
}
