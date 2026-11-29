// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconArrowLeft } from "@tabler/icons-react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlbumView } from "@/components/app/albums/album-view";

export const Route = createFileRoute("/app/albums/$id")({
	component: AlbumDetailPage,
});

function AlbumDetailPage() {
	const { id } = Route.useParams();
	const { session } = Route.useRouteContext();

	return (
		<AlbumView
			albumId={id}
			currentUserId={session.userId}
			currentUserRole={session.role}
			backButton={
				<Link
					to="/app/albums"
					className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
					title="Wróć do albumów"
				>
					<IconArrowLeft className="h-5 w-5" aria-hidden="true" />
				</Link>
			}
		/>
	);
}
