// SPDX-License-Identifier: AGPL-3.0-or-later
import { IconLogout } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
	type AdminMemberSession,
	fetchMemberSessions,
	revokeAllMemberSessions,
	revokeMemberSession,
} from "@/api/sessions";
import { ConfirmDialog } from "@/components/app/shared/confirm-dialog";
import { DeviceIcon } from "@/components/app/shared/device-icon";
import { formatPostDate, formatRelativeTime } from "@/components/app/shared/post-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";

/** Fabryka klucza listy sesji członka (invalidacja po odwołaniu). */
const memberSessionsQueryKey = (memberId: string) =>
	["admin", "members", memberId, "sessions"] as const;

/** Polska treść błędu API (ApiError niesie komunikat serwera, reszta — fallback). */
function errorMessage(error: unknown, fallback: string): string {
	return error instanceof Error && error.message ? error.message : fallback;
}

interface MemberSessionRowProps {
	session: AdminMemberSession;
	/** Odwołanie tej sesji — od razu, bez potwierdzenia (odwracalne logowaniem). */
	onRevoke: (sessionId: string) => void;
}

function MemberSessionRow({ session, onRevoke }: MemberSessionRowProps) {
	return (
		<li className="flex items-center gap-3 py-2">
			<DeviceIcon label={session.deviceLabel} />
			<div className="min-w-0 flex-1">
				<span className="block truncate text-sm font-medium text-foreground">
					{session.deviceLabel}
				</span>
				<p className="text-xs text-muted-foreground">
					ostatnia aktywność: {formatRelativeTime(session.lastActiveAt)}
				</p>
				<p className="text-xs text-muted-foreground">
					zalogowano: {formatPostDate(session.createdAt)}
				</p>
			</div>
			<Button
				size="icon"
				variant="ghost"
				title="Odwołaj sesję"
				aria-label={`Odwołaj sesję ${session.deviceLabel}`}
				onClick={() => onRevoke(session.id)}
			>
				<IconLogout className="h-4 w-4" aria-hidden="true" />
			</Button>
		</li>
	);
}

interface MemberSessionsSectionProps {
	memberId: string;
	memberName: string;
}

/**
 * Sekcja „Sesje" w dialogu „i" członka panelu admina (#262): lista aktywnych
 * sesji z odwołaniem pojedynczej oraz masowym „Odwołaj wszystkie urządzenia".
 */
export function MemberSessionsSection({ memberId, memberName }: MemberSessionsSectionProps) {
	const queryClient = useQueryClient();
	const query = useQuery({
		queryKey: memberSessionsQueryKey(memberId),
		queryFn: () => fetchMemberSessions(memberId),
	});
	const [confirmingAll, setConfirmingAll] = useState(false);

	const revoke = useMutation({
		mutationFn: (sessionId: string) => revokeMemberSession(memberId, sessionId),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: memberSessionsQueryKey(memberId) });
		},
	});
	const revokeAll = useMutation({
		mutationFn: () => revokeAllMemberSessions(memberId),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: memberSessionsQueryKey(memberId) });
			setConfirmingAll(false);
		},
	});

	const sessions = query.data ?? [];

	return (
		<section className="space-y-2">
			<p className="text-sm font-medium text-foreground">Sesje</p>

			{query.isPending ? (
				<Loader loading />
			) : query.isError ? (
				<Alert variant="destructive">
					{errorMessage(query.error, "Nie udało się pobrać sesji członka")}
				</Alert>
			) : sessions.length === 0 ? (
				<p className="text-sm text-muted-foreground">Brak aktywnych sesji</p>
			) : (
				<ul className="divide-y divide-border">
					{sessions.map((session) => (
						<MemberSessionRow
							key={session.id}
							session={session}
							onRevoke={(sessionId) => revoke.mutate(sessionId)}
						/>
					))}
				</ul>
			)}

			<Button
				variant="outline"
				className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive"
				disabled={sessions.length < 2 || revokeAll.isPending}
				onClick={() => {
					revokeAll.reset();
					setConfirmingAll(true);
				}}
			>
				Odwołaj wszystkie urządzenia
			</Button>

			{revoke.isError && (
				<Alert variant="destructive">
					{errorMessage(revoke.error, "Nie udało się odwołać sesji członka")}
				</Alert>
			)}

			<ConfirmDialog
				open={confirmingAll}
				onOpenChange={(open) => {
					if (!open) {
						revokeAll.reset();
						setConfirmingAll(false);
					}
				}}
				title="Odwołać wszystkie urządzenia?"
				description={`Wszystkie aktywne sesje członka ${memberName} zostaną wylogowane.`}
				error={
					revokeAll.isError
						? errorMessage(revokeAll.error, "Nie udało się odwołać sesji członka")
						: null
				}
				confirmLabel="Odwołaj wszystkie"
				pendingLabel="Odwołuję..."
				pending={revokeAll.isPending}
				onConfirm={() => revokeAll.mutate()}
			/>
		</section>
	);
}
