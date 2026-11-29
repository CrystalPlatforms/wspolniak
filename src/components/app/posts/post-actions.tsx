// SPDX-License-Identifier: AGPL-3.0-or-later
import { IconPencil, IconPinned, IconTrash } from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { apiErrorMessage } from "@/api/client";
import { deletePost, postKeys, setPostPinned } from "@/api/posts";
import { ActionsMenu, ActionsMenuItem } from "@/components/app/shared/actions-menu";
import { ConfirmDialog } from "@/components/app/shared/confirm-dialog";

interface PostActionsProps {
	postId: string;
	/** Przypinanie i odepinanie — tylko admin. */
	canPin: boolean;
	pinned?: boolean;
	onDeleted?: () => void;
}

/** Menu „..." posta: edycja, (admin) przypięcie, usunięcie z potwierdzeniem. */
export function PostActions({ postId, canPin, pinned, onDeleted }: PostActionsProps) {
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const [deleteOpen, setDeleteOpen] = useState(false);

	const deleteMutation = useMutation({
		mutationFn: () => deletePost(postId),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: postKeys.all });
			setDeleteOpen(false);
			onDeleted?.();
		},
	});

	const pinMutation = useMutation({
		mutationFn: () => setPostPinned(postId, !pinned),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: postKeys.all });
		},
	});

	const deleteError = deleteMutation.isError
		? apiErrorMessage(deleteMutation.error, {
				forbidden: "Brak uprawnień do usunięcia tego posta",
				fallback: "Nie udało się usunąć posta",
			})
		: null;

	return (
		<>
			<ActionsMenu label="Opcje posta">
				<ActionsMenuItem
					icon={IconPencil}
					onSelect={() => navigate({ to: "/app/post/$id/edit", params: { id: postId } })}
				>
					Edytuj
				</ActionsMenuItem>
				{canPin && (
					<ActionsMenuItem icon={IconPinned} onSelect={() => pinMutation.mutate()}>
						{pinned ? "Odepnij post" : "Przypnij post"}
					</ActionsMenuItem>
				)}
				<ActionsMenuItem
					icon={IconTrash}
					variant="destructive"
					onSelect={() => {
						deleteMutation.reset();
						setDeleteOpen(true);
					}}
				>
					Usuń post
				</ActionsMenuItem>
			</ActionsMenu>

			<ConfirmDialog
				open={deleteOpen}
				onOpenChange={setDeleteOpen}
				title="Usuń post"
				description="Czy na pewno chcesz usunąć ten post? Tej operacji nie można cofnąć."
				error={deleteError}
				confirmLabel="Usuń"
				pendingLabel="Usuwanie..."
				pending={deleteMutation.isPending}
				onConfirm={() => deleteMutation.mutate()}
			/>
		</>
	);
}
