// SPDX-License-Identifier: AGPL-3.0-or-later
import { createFileRoute, redirect } from "@tanstack/react-router";
import { AdminPage } from "@/components/app/admin/admin-page";

export const Route = createFileRoute("/app/admin")({
	beforeLoad: ({ context }) => {
		if (context.session.role !== "admin") {
			throw redirect({ to: "/app" });
		}
	},
	// Powrót z OAuth YouTube (video.ts) przekazuje wynik w ?youtube=connected|error.
	validateSearch: (search: Record<string, unknown>): { youtube?: "connected" | "error" } => ({
		youtube:
			search.youtube === "connected" || search.youtube === "error" ? search.youtube : undefined,
	}),
	component: AdminRoute,
});

function AdminRoute() {
	const { youtube } = Route.useSearch();
	return <AdminPage youtube={youtube} />;
}
