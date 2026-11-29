// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconPencil, IconTrash } from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiErrorMessage } from "@/api/client";
import { commentKeys, deleteComment, updateComment } from "@/api/comments";
import { postKeys } from "@/api/posts";
import { ActionsMenu, ActionsMenuItem } from "@/components/app/shared/actions-menu";
import { ConfirmDialog, DialogActionButton } from "@/components/app/shared/confirm-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Loader } from "@/components/ui/loader";
import { Textarea } from "@/components/ui/textarea";
import { MAX_COMMENT_LENGTH } from "@/db/comments/schema";

interface CommentActionsProps {
	postId: string;
	commentId: string;
	body: string;
}

/** Menu „..." komentarza: edycja w dialogu i usunięcie z potwierdzeniem. */
export function CommentActions({ postId, commentId, body }: CommentActionsProps) {
	const queryClient = useQueryClient();
	const [editOpen, setEditOpen] = useState(false);
	const [deleteOpen, setDeleteOpen] = useState(false);
	const [editValue, setEditValue] = useState(body);

	const editMutation = useMutation({
		mutationFn: (newBody: string) => updateComment(postId, commentId, { body: newBody }),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: commentKeys.list(postId) });
			setEditOpen(false);
		},
	});

	const deleteMutation = useMutation({
		mutationFn: () => deleteComment(postId, commentId),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: commentKeys.list(postId) });
			queryClient.invalidateQueries({ queryKey: postKeys.all });
			setDeleteOpen(false);
		},
	});

	const editError = editMutation.isError
		? apiErrorMessage(editMutation.error, {
				forbidden: "Brak uprawnień do edycji tego komentarza",
				fallback: "Nie udało się edytować komentarza",
			})
		: null;
	const deleteError = deleteMutation.isError
		? apiErrorMessage(deleteMutation.error, {
				forbidden: "Brak uprawnień do usunięcia tego komentarza",
				fallback: "Nie udało się usunąć komentarza",
			})
		: null;

	return (
		<>
			<ActionsMenu label="Opcje komentarza">
				<ActionsMenuItem
					icon={IconPencil}
					onSelect={() => {
						setEditValue(body);
						editMutation.reset();
						setEditOpen(true);
					}}
				>
					Edytuj
				</ActionsMenuItem>
				<ActionsMenuItem
					icon={IconTrash}
					variant="destructive"
					onSelect={() => {
						deleteMutation.reset();
						setDeleteOpen(true);
					}}
				>
					Usuń
				</ActionsMenuItem>
			</ActionsMenu>

			<Dialog open={editOpen} onOpenChange={setEditOpen}>
				<DialogContent className="max-h-[90vh] overflow-y-auto">
					<DialogHeader>
						<DialogTitle>Edytuj komentarz</DialogTitle>
					</DialogHeader>
					{editError && (
						<Alert variant="destructive">
							<AlertDescription>{editError}</AlertDescription>
						</Alert>
					)}
					<Textarea
						value={editValue}
						onChange={(e) => setEditValue(e.target.value)}
						maxLength={MAX_COMMENT_LENGTH}
						rows={3}
					/>
					<DialogFooter className="gap-2 sm:gap-0">
						<DialogActionButton variant="outline" onClick={() => setEditOpen(false)}>
							Anuluj
						</DialogActionButton>
						<DialogActionButton
							onClick={() => editMutation.mutate(editValue)}
							disabled={editMutation.isPending || !editValue.trim()}
						>
							<Loader loading={editMutation.isPending} />
							{editMutation.isPending ? "Zapisywanie..." : "Zapisz"}
						</DialogActionButton>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			<ConfirmDialog
				open={deleteOpen}
				onOpenChange={setDeleteOpen}
				title="Usuń komentarz"
				description="Czy na pewno chcesz usunąć ten komentarz?"
				error={deleteError}
				confirmLabel="Usuń"
				pendingLabel="Usuwanie..."
				pending={deleteMutation.isPending}
				onConfirm={() => deleteMutation.mutate()}
			/>
		</>
	);
}
