// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconDots, IconPencil, IconPinned, IconTrash } from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { apiErrorMessage } from "@/api/client";
import { deletePost, postKeys, setPostPinned } from "@/api/posts";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Loader } from "@/components/ui/loader";

interface PostActionsProps {
	postId: string;
	description: string | null;
	onDeleted?: () => void;
	isAdmin?: boolean;
	pinned?: boolean;
}

export function PostActions({
	postId,
	description: _description,
	onDeleted,
	isAdmin,
	pinned,
}: PostActionsProps) {
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const [deleteOpen, setDeleteOpen] = useState(false);
	const deleteButtonRef = useRef<HTMLButtonElement>(null);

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
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button variant="ghost" size="icon" className="size-12 sm:size-16">
						<IconDots className="size-6 sm:size-8" aria-hidden="true" />
						<span className="sr-only">Opcje posta</span>
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" side="top" className="min-w-48">
					<DropdownMenuItem
						onSelect={() => navigate({ to: "/app/post/$id/edit", params: { id: postId } })}
						className="py-3 sm:py-1.5 text-base sm:text-sm"
					>
						<IconPencil aria-hidden="true" />
						Edytuj
					</DropdownMenuItem>
					{isAdmin && (
						<DropdownMenuItem
							onSelect={() => pinMutation.mutate()}
							className="py-3 sm:py-1.5 text-base sm:text-sm"
						>
							<IconPinned aria-hidden="true" />
							{pinned ? "Odepnij post" : "Przypnij post"}
						</DropdownMenuItem>
					)}
					<DropdownMenuItem
						variant="destructive"
						onSelect={() => {
							deleteMutation.reset();
							setDeleteOpen(true);
						}}
						className="py-3 sm:py-1.5 text-base sm:text-sm"
					>
						<IconTrash aria-hidden="true" />
						Usuń post
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>

			<Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
				<DialogContent
					className="max-h-[90vh] overflow-y-auto"
					onOpenAutoFocus={(e) => {
						e.preventDefault();
						deleteButtonRef.current?.focus();
					}}
				>
					<DialogHeader>
						<DialogTitle>Usuń post</DialogTitle>
						<DialogDescription>
							Czy na pewno chcesz usunąć ten post? Tej operacji nie można cofnąć.
						</DialogDescription>
					</DialogHeader>
					{deleteError && (
						<Alert variant="destructive">
							<AlertDescription>{deleteError}</AlertDescription>
						</Alert>
					)}
					<DialogFooter className="gap-2 sm:gap-0">
						<Button
							variant="outline"
							onClick={() => setDeleteOpen(false)}
							className="h-12 text-base sm:h-auto sm:text-sm flex-1 sm:flex-none"
						>
							Anuluj
						</Button>
						<Button
							ref={deleteButtonRef}
							variant="destructive"
							onClick={() => deleteMutation.mutate()}
							disabled={deleteMutation.isPending}
							className="h-12 text-base sm:h-auto sm:text-sm flex-1 sm:flex-none"
						>
							<Loader loading={deleteMutation.isPending} />
							{deleteMutation.isPending ? "Usuwanie..." : "Usuń"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}
