// SPDX-License-Identifier: AGPL-3.0-or-later

import {
	IconAlertTriangle,
	IconArrowLeft,
	IconCheck,
	IconCopy,
	IconPlus,
	IconRoute,
} from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import {
	adminKeys,
	createMember,
	deleteMember,
	disconnectYoutube,
	fetchMaintenanceConfig,
	fetchMembers,
	fetchYoutubeConnection,
	regenerateMemberLink,
	renameMember,
	updateMaintenance,
} from "@/api/admin";
import { postKeys } from "@/api/posts";
import { MaintenanceSection } from "@/components/admin/maintenance-section";
import { MemberRow } from "@/components/admin/member-row";
import { ShareCodeDialog } from "@/components/admin/share-code-dialog";
import { YoutubeConnection } from "@/components/admin/youtube-connection";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Loader } from "@/components/ui/loader";
import { DEFAULT_MAINTENANCE_CONFIG } from "@/db/instance/defaults";
import { useCopied } from "@/lib/use-copied";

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
	component: AdminPage,
});

function AdminPage() {
	const queryClient = useQueryClient();
	const [newName, setNewName] = useState("");
	const { copied, copy } = useCopied();
	const [lastMagicLink, setLastMagicLink] = useState<{ name: string; link: string } | null>(null);
	const [addDialogOpen, setAddDialogOpen] = useState(false);
	const [maintenanceDialogOpen, setMaintenanceDialogOpen] = useState(false);
	// #166: dialog kodu dostępu /share.
	const [shareCodeDialogOpen, setShareCodeDialogOpen] = useState(false);

	const membersQuery = useQuery({
		queryKey: adminKeys.members,
		queryFn: fetchMembers,
	});

	const createMutation = useMutation({
		mutationFn: createMember,
		onSuccess: async (data) => {
			setLastMagicLink({ name: data.user.name, link: data.magicLink });
			setNewName("");
			setAddDialogOpen(false);
			await queryClient.invalidateQueries({ queryKey: adminKeys.members });
		},
	});

	const deleteMutation = useMutation({
		mutationFn: deleteMember,
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: adminKeys.members });
		},
	});

	const regenerateMutation = useMutation({
		mutationFn: async ({ id, name }: { id: string; name: string }) => {
			const link = await regenerateMemberLink(id);
			return { name, link };
		},
	});

	const renameMutation = useMutation({
		mutationFn: ({ id, name }: { id: string; name: string }) => renameMember(id, name),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: adminKeys.members });
			await queryClient.invalidateQueries({ queryKey: postKeys.feed() });
		},
	});

	const maintenanceQuery = useQuery({
		queryKey: adminKeys.maintenance,
		queryFn: fetchMaintenanceConfig,
	});

	const maintenanceMutation = useMutation({
		mutationFn: updateMaintenance,
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: adminKeys.maintenance });
		},
	});

	const youtubeConnectionQuery = useQuery({
		queryKey: adminKeys.youtubeConnection,
		queryFn: fetchYoutubeConnection,
	});

	const youtubeDisconnectMutation = useMutation({
		mutationFn: disconnectYoutube,
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: adminKeys.youtubeConnection });
		},
	});

	const { youtube } = Route.useSearch();

	function handleCreate(e: React.FormEvent) {
		e.preventDefault();
		const trimmed = newName.trim();
		if (!trimmed) return;
		createMutation.reset();
		createMutation.mutate(trimmed);
	}

	return (
		<div className="max-w-2xl bg-background px-4 py-6 pb-28 sm:pb-6">
			<div className="mb-6 flex items-center gap-2">
				<a href="/app">
					<button
						type="button"
						className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
						title="Wróć"
					>
						<IconArrowLeft className="h-5 w-5" aria-hidden="true" />
					</button>
				</a>
				<h1 className="text-2xl font-bold text-foreground">Zarządzanie</h1>
				<div className="flex-1" />
				<div className="flex items-center gap-2">
					<Button
						variant="ghost"
						size="lg"
						onClick={() => setAddDialogOpen(true)}
						title="Dodaj członka"
					>
						<IconPlus className="size-6" aria-hidden="true" />
					</Button>
					<Button
						variant="ghost"
						size="lg"
						onClick={() => setMaintenanceDialogOpen(true)}
						title="Tryb awaryjny"
					>
						<IconAlertTriangle className="h-4 w-4" aria-hidden="true" />
					</Button>
					<Button
						variant="ghost"
						size="lg"
						onClick={() => setShareCodeDialogOpen(true)}
						title="Kod dostępu /share"
					>
						<IconRoute className="h-4 w-4" aria-hidden="true" />
					</Button>
				</div>
			</div>

			<Dialog open={maintenanceDialogOpen} onOpenChange={setMaintenanceDialogOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Tryb awaryjny</DialogTitle>
					</DialogHeader>
					<MaintenanceSection
						config={maintenanceQuery.data ?? DEFAULT_MAINTENANCE_CONFIG}
						isSaving={maintenanceMutation.isPending}
						errorMessage={
							maintenanceMutation.isError ? maintenanceMutation.error.message : undefined
						}
						onSave={(input) => {
							maintenanceMutation.reset();
							maintenanceMutation.mutate(input);
						}}
					/>
				</DialogContent>
			</Dialog>

			<ShareCodeDialog open={shareCodeDialogOpen} onOpenChange={setShareCodeDialogOpen} />

			<Dialog
				open={addDialogOpen}
				onOpenChange={(open) => {
					setAddDialogOpen(open);
					if (!open) {
						setNewName("");
						createMutation.reset();
					}
				}}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Dodaj członka</DialogTitle>
					</DialogHeader>

					{createMutation.isError && (
						<Alert variant="destructive">{createMutation.error.message}</Alert>
					)}

					<form onSubmit={handleCreate} className="flex gap-2">
						<Input
							value={newName}
							onChange={(e) => setNewName(e.target.value)}
							placeholder="Imię nowego członka..."
							className="flex-1"
							autoFocus
						/>
						<Button type="submit" disabled={!newName.trim() || createMutation.isPending}>
							{createMutation.isPending ? (
								<Loader loading={createMutation.isPending} />
							) : (
								<IconPlus className="h-4 w-4" aria-hidden="true" />
							)}
							{createMutation.isPending ? "Dodaję..." : "Dodaj"}
						</Button>
					</form>
				</DialogContent>
			</Dialog>

			{lastMagicLink && (
				<div className="mb-6 rounded-lg border border-border bg-card p-4">
					<p className="mb-2 text-sm font-medium text-foreground">
						Link logowania dla <strong>{lastMagicLink.name}</strong>:
					</p>
					<div className="flex items-center gap-2">
						<code className="flex-1 overflow-x-auto rounded bg-muted px-2 py-1 text-xs text-foreground">
							{lastMagicLink.link}
						</code>
						<Button size="sm" variant="outline" onClick={() => copy(lastMagicLink.link)}>
							{copied ? (
								<IconCheck className="h-4 w-4" aria-hidden="true" />
							) : (
								<IconCopy className="h-4 w-4" aria-hidden="true" />
							)}
						</Button>
					</div>
					<p className="mt-2 text-xs text-muted-foreground">
						Wyślij ten link osobie — po kliknięciu zostanie zalogowana.
					</p>
				</div>
			)}

			{membersQuery.data && (
				<div className="space-y-2">
					{membersQuery.data.map((member) => (
						<MemberRow
							key={member.id}
							member={member}
							isRegenerating={regenerateMutation.isPending}
							isDeleting={deleteMutation.isPending}
							onRegenerate={async () => {
								const result = await regenerateMutation.mutateAsync({
									id: member.id,
									name: member.name,
								});
								return result.link;
							}}
							onDelete={() => deleteMutation.mutate(member.id)}
							onRename={(id, name) => renameMutation.mutateAsync({ id, name })}
						/>
					))}
				</div>
			)}

			<div className="mt-6">
				<YoutubeConnection
					connection={youtubeConnectionQuery.data}
					isDisconnecting={youtubeDisconnectMutation.isPending}
					onDisconnect={() => youtubeDisconnectMutation.mutate()}
					flash={youtube ?? null}
				/>
			</div>
		</div>
	);
}
