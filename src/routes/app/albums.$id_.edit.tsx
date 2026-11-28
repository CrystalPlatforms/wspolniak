// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconArrowLeft } from "@tabler/icons-react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlbumEditForm } from "@/components/app/album-edit-form";

export const Route = createFileRoute("/app/albums/$id_/edit")({
	component: AlbumEditPage,
});

/**
 * Ekran „Edytuj album" (reviza #187): tytuł + usuwanie albumu siedzą w formie;
 * po zapisie wracamy do widoku albumu, po usunięciu — do listy albumów.
 */
function AlbumEditPage() {
	const { id } = Route.useParams();
	const navigate = useNavigate();

	return (
		<div className="max-w-2xl bg-background px-4 py-6 pb-28 sm:pb-6">
			<AlbumEditForm
				albumId={id}
				onSaved={() => navigate({ to: "/app/albums/$id", params: { id } })}
				onDeleted={() => navigate({ to: "/app/albums" })}
				backButton={
					<Link
						to="/app/albums/$id"
						params={{ id }}
						className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
						title="Wróć do albumu"
					>
						<IconArrowLeft className="h-5 w-5" aria-hidden="true" />
					</Link>
				}
			/>
		</div>
	);
}
