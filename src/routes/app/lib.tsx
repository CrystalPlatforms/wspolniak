// SPDX-License-Identifier: AGPL-3.0-or-later
import { createFileRoute } from "@tanstack/react-router";
import { BookmarksList } from "@/components/app/feed/bookmarks-list";

export const Route = createFileRoute("/app/lib")({
	component: BibliotekaPage,
});

function BibliotekaPage() {
	const { session } = Route.useRouteContext();

	return (
		<>
			<h1 className="mb-6 text-2xl font-bold text-foreground">Biblioteka</h1>
			<BookmarksList currentUserId={session.userId} currentUserRole={session.role} />
		</>
	);
}
