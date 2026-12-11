// SPDX-License-Identifier: AGPL-3.0-or-later
import { createFileRoute } from "@tanstack/react-router";
import { CalendarPage } from "@/components/app/calendar/calendar-page";

export const Route = createFileRoute("/app/calendar")({
	component: CalendarRoute,
});

function CalendarRoute() {
	const { session } = Route.useRouteContext();
	return <CalendarPage isAdmin={session.role === "admin"} />;
}
