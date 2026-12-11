// SPDX-License-Identifier: AGPL-3.0-or-later
import { IconLogout } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { fetchSessions, type MemberSession, revokeSession } from "@/api/sessions";
import { ConfirmDialog } from "@/components/app/shared/confirm-dialog";
import { DeviceIcon } from "@/components/app/shared/device-icon";
import { formatRelativeTime } from "@/components/app/shared/post-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";

/** Fabryka klucza listy własnych sesji (invalidacja po odwołaniu). */
const sessionsQueryKey = ["sessions"] as const;

/** Polska treść błędu API (ApiError niesie komunikat serwera, reszta — fallback). */
function errorMessage(error: unknown, fallback: string): string {
	return error instanceof Error && error.message ? error.message : fallback;
}

interface SessionRowProps {
	session: MemberSession;
	/** Odwołanie tej sesji — otwiera potwierdzenie; wiersz bieżący go nie dostaje. */
	onRevoke: (session: MemberSession) => void;
}

function SessionRow({ session, onRevoke }: SessionRowProps) {
	return (
		<li className="flex items-center gap-3 py-2">
			<DeviceIcon label={session.deviceLabel} />
			<div className="min-w-0 flex-1">
				<div className="flex items-center gap-2">
					<span className="truncate text-sm font-medium text-foreground">
						{session.deviceLabel}
					</span>
					{session.current && (
						<span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
							to urządzenie
						</span>
					)}
				</div>
				<p className="text-xs text-muted-foreground">
					ostatnia aktywność: {formatRelativeTime(session.lastActiveAt)}
				</p>
			</div>
			{!session.current && (
				<Button
					size="icon"
					variant="ghost"
					title="Wyloguj urządzenie"
					aria-label={`Wyloguj urządzenie ${session.deviceLabel}`}
					onClick={() => onRevoke(session)}
				>
					<IconLogout className="h-4 w-4" aria-hidden="true" />
				</Button>
			)}
		</li>
	);
}

/**
 * Sekcja „Sesje" w Ustawieniach (#261): lista własnych sesji z badge „to
 * urządzenie" przy bieżącej; pozostałe można zdalnie wylogować z potwierdzeniem.
 */
export function SessionsSection() {
	const queryClient = useQueryClient();
	const query = useQuery({ queryKey: sessionsQueryKey, queryFn: fetchSessions });
	const [confirmingId, setConfirmingId] = useState<string | null>(null);
	const revoke = useMutation({
		mutationFn: (sessionId: string) => revokeSession(sessionId),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: sessionsQueryKey });
			setConfirmingId(null);
		},
	});

	function handleRevoke(session: MemberSession) {
		revoke.reset();
		setConfirmingId(session.id);
	}

	const sessions = query.data ?? [];
	// Stan pusty (#261): brak sesji albo tylko bieżąca — krótki tekst zamiast listy.
	const showEmptyState =
		sessions.length === 0 || (sessions.length === 1 && Boolean(sessions[0]?.current));
	const confirming = sessions.find((s) => s.id === confirmingId);

	return (
		<section className="rounded-lg border border-border bg-card p-4">
			<h2 className="mb-3 text-lg font-semibold text-foreground">Sesje</h2>

			{query.isError && (
				<Alert variant="destructive" className="mb-3">
					{errorMessage(query.error, "Nie udało się pobrać listy sesji")}
				</Alert>
			)}

			{query.isPending ? (
				<Loader loading />
			) : showEmptyState ? (
				<p className="text-sm text-muted-foreground">Tylko to urządzenie</p>
			) : (
				<ul className="divide-y divide-border">
					{sessions.map((session) => (
						<SessionRow key={session.id} session={session} onRevoke={handleRevoke} />
					))}
				</ul>
			)}

			<ConfirmDialog
				open={Boolean(confirming)}
				onOpenChange={(open) => {
					if (!open) {
						revoke.reset();
						setConfirmingId(null);
					}
				}}
				title="Wylogować urządzenie?"
				description={
					confirming
						? `Urządzenie „${confirming.deviceLabel}" straci dostęp do Wspólniaka i wróci do ekranu logowania.`
						: undefined
				}
				error={
					revoke.isError ? errorMessage(revoke.error, "Nie udało się wylogować urządzenia") : null
				}
				confirmLabel="Wyloguj"
				pendingLabel="Wylogowuję..."
				pending={revoke.isPending}
				onConfirm={() => {
					if (confirmingId) revoke.mutate(confirmingId);
				}}
			/>
		</section>
	);
}
