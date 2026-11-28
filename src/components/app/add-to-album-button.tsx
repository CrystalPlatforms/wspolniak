// SPDX-License-Identifier: AGPL-3.0-or-later
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { addAlbumItems, albumKeys, fetchAddableAlbums } from "@/api/albums";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Loader } from "@/components/ui/loader";

interface AddToAlbumButtonProps {
	/** cfImageId zdjęcia z posta — jedyny rodzaj elementu, jaki ten przycisk dokłada. */
	itemRef: string;
	ariaLabel: string;
	className?: string;
	/** Zawartość triggera — styl i etykieta należą do mount-pointu. */
	children: ReactNode;
}

export function AddToAlbumButton({
	itemRef,
	ariaLabel,
	className,
	children,
}: AddToAlbumButtonProps) {
	const [open, setOpen] = useState(false);

	return (
		<>
			<button
				type="button"
				aria-label={ariaLabel}
				className={className}
				onClick={(e) => {
					// Overlay lightboxa zamyka się od kliknięcia w tło — trigger nie może go odpalić.
					e.stopPropagation();
					setOpen(true);
				}}
			>
				{children}
			</button>
			<AddToAlbumDialog open={open} onOpenChange={setOpen} itemRef={itemRef} />
		</>
	);
}

interface AddToAlbumDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	itemRef: string;
}

/**
 * Dialog „Dodaj do albumu" — deep module: cała logika wyboru albumu, dodawania
 * i empty state'u z skrótem do tworzenia albumu schowana za jednym komponentem.
 */
function AddToAlbumDialog({ open, onOpenChange, itemRef }: AddToAlbumDialogProps) {
	const queryClient = useQueryClient();
	const navigate = useNavigate();

	const { data, isPending, isError } = useQuery({
		queryKey: albumKeys.addable(),
		queryFn: fetchAddableAlbums,
		enabled: open,
	});

	const addToAlbum = useMutation({
		mutationFn: (album: { id: string; title: string }) =>
			addAlbumItems(album.id, { kind: "post_photo", refs: [itemRef] }),
		onSuccess: () => {
			// Bez toastu potwierdzającego (revizja usera #173): dialog się zamyka,
			// element od razu widać w albumie — sukces jest oczywisty.
			// Prefix ["albums"] łapie listę, detail i „addable" — wszystkie widoki.
			queryClient.invalidateQueries({ queryKey: albumKeys.all });
			onOpenChange(false);
		},
		onError: () => toast.error("Nie udało się dodać do albumu"),
	});

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-sm">
				<DialogHeader>
					<DialogTitle>Dodaj do albumu</DialogTitle>
					<DialogDescription>Wybierz album, do którego dołączyć element.</DialogDescription>
				</DialogHeader>

				{isPending ? (
					<div className="flex items-center justify-center py-6" aria-busy="true">
						<Loader />
					</div>
				) : isError ? (
					<p role="alert" className="text-sm text-destructive">
						Nie udało się pobrać albumów.
					</p>
				) : (data?.data ?? []).length === 0 ? (
					<div className="flex flex-col items-start gap-3 py-2">
						<p className="text-sm text-muted-foreground">
							Nie masz albumów, musisz najpierw stworzyć.
						</p>
						<Button
							onClick={() => {
								onOpenChange(false);
								navigate({ to: "/app/new-album" });
							}}
						>
							Stwórz album
						</Button>
					</div>
				) : (
					<div className="flex max-h-64 flex-col gap-1 overflow-y-auto">
						{(data?.data ?? []).map((album) => (
							<Button
								key={album.id}
								variant="ghost"
								className="w-full justify-start"
								disabled={addToAlbum.isPending}
								onClick={() => addToAlbum.mutate(album)}
							>
								{album.title}
							</Button>
						))}
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}
