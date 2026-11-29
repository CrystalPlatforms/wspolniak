// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconPhotoPlus, IconX } from "@tabler/icons-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
	addAlbumItems,
	albumKeys,
	deleteAlbum,
	fetchAlbum,
	removeAlbumItem,
	updateAlbum,
} from "@/api/albums";
import { ApiError, apiErrorMessage } from "@/api/client";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { Skeleton } from "@/components/ui/skeleton";
import { MAX_ALBUM_TITLE_LENGTH } from "@/db/albums/schema";
import { getImageUrl } from "@/images/client";
import { uploadImages } from "@/images/upload";

const NO_ACCESS = "Brak uprawnień do zarządzania tym albumem";
const SAVE_FAILURE = { forbidden: NO_ACCESS, fallback: "Nie udało się zapisać zmian" };
const ADD_CONTENT_FAILURE = {
	forbidden: "Nie udało się dodać zawartości do albumu",
	fallback: "Nie udało się dodać zawartości do albumu",
};
const DELETE_FAILURE = {
	forbidden: "Brak uprawnień do usunięcia tego albumu",
	fallback: "Nie udało się usunąć albumu",
};
const REMOVE_ITEM_FAILURE = "Nie udało się usunąć elementu z albumu";

/** Uruchamia krok zapisu; null = sukces, inaczej polski komunikat błędu tego kroku.
 *  Komunikat serwera (np. „Tytuł jest wymagany") przechodzi dalej — generyczne
 *  „Validation failed" i błędy sieciowe dostają polski fallback. */
async function runStep(
	run: () => Promise<unknown>,
	messages: { forbidden: string; fallback: string },
): Promise<string | null> {
	try {
		await run();
		return null;
	} catch (error) {
		if (
			error instanceof ApiError &&
			error.status !== 403 &&
			error.message !== "Validation failed"
		) {
			return error.message;
		}
		return apiErrorMessage(error, messages);
	}
}

interface AlbumEditFormProps {
	albumId: string;
	/** Callback po zapisie (parent nawiguje do widoku albumu). */
	onSaved: () => void;
	/** Callback po usunięciu albumu (parent nawiguje do listy). */
	onDeleted: () => void;
	/** Slot na przycisk wstecz w nagłówku (reviza #187). */
	backButton?: ReactNode;
}

/**
 * Ekran „Edytuj album" (reviza #187) — na wzór ekranu tworzenia albumu:
 * nagłówek ze strzałką, mniejszy input tytułu, „Zapisz zmiany" (PATCH tytułu +
 * nowe zdjęcia) oraz strefa zagrożenia z „Usuń album" (DELETE + dialog
 * potwierdzenia). Usuwanie istniejących elementów edytuje się per-element.
 */
export function AlbumEditForm({ albumId, onSaved, onDeleted, backButton }: AlbumEditFormProps) {
	const { data, isPending, isError } = useQuery({
		queryKey: albumKeys.detail(albumId),
		queryFn: () => fetchAlbum(albumId),
	});
	const queryClient = useQueryClient();
	const [title, setTitle] = useState("");
	const [titleInitialized, setTitleInitialized] = useState(false);
	const [savePending, setSavePending] = useState(false);
	const [saveError, setSaveError] = useState<string | null>(null);
	const [deleteOpen, setDeleteOpen] = useState(false);
	const [deletePending, setDeletePending] = useState(false);
	const [deleteError, setDeleteError] = useState<string | null>(null);
	const [pendingPhotos, setPendingPhotos] = useState<File[]>([]);
	const [pendingPreviews, setPendingPreviews] = useState<string[]>([]);
	const imageInputRef = useRef<HTMLInputElement>(null);

	function invalidateAlbums() {
		queryClient.invalidateQueries({ queryKey: albumKeys.all });
	}

	function handleFilesChange(fileList: FileList | null) {
		const incoming = Array.from(fileList ?? []);
		if (incoming.length === 0) return;
		const merged = [...pendingPhotos, ...incoming];
		setPendingPhotos(merged);
		setPendingPreviews(merged.map((f) => URL.createObjectURL(f)));
		if (imageInputRef.current) imageInputRef.current.value = "";
	}

	function removePendingPhoto(index: number) {
		const merged = pendingPhotos.filter((_, i) => i !== index);
		setPendingPhotos(merged);
		setPendingPreviews(merged.map((f) => URL.createObjectURL(f)));
	}

	/** Wyciąga istniejący element z albumu (źródło nietknięte — #173). */
	async function removeExistingItem(itemId: string) {
		try {
			await removeAlbumItem(albumId, itemId);
			invalidateAlbums();
		} catch {
			setSaveError(REMOVE_ITEM_FAILURE);
		}
	}

	// Tytuł wypełniamy RAZ — po pierwszym załadowaniu (edycja usera nie jest
	// nadpisywana przez refetch).
	useEffect(() => {
		if (!titleInitialized && data?.data?.title !== undefined) {
			setTitle(data.data.title);
			setTitleInitialized(true);
		}
	}, [data, titleInitialized]);

	/** Zapis krokami: tytuł (PATCH), potem nowe zdjęcia (CF Images → POST items). */
	async function saveChanges(): Promise<string | null> {
		const renameFailure = await runStep(
			() => updateAlbum(albumId, { title: title.trim() }),
			SAVE_FAILURE,
		);
		if (renameFailure !== null) return renameFailure;
		if (pendingPhotos.length === 0) return null;
		try {
			const photoIds = await uploadImages(pendingPhotos);
			return await runStep(
				() => addAlbumItems(albumId, { kind: "own_image", refs: photoIds }),
				ADD_CONTENT_FAILURE,
			);
		} catch (error) {
			// Upload ma własne polskie komunikaty (UploadFlowError) — przechodzą bez zmian.
			return error instanceof Error ? error.message : ADD_CONTENT_FAILURE.fallback;
		}
	}

	async function handleSave(event: React.FormEvent) {
		event.preventDefault();
		if (!title.trim() || savePending) return;
		setSaveError(null);
		setSavePending(true);
		const failure = await saveChanges();
		setSavePending(false);
		if (failure !== null) {
			setSaveError(failure);
			return;
		}
		invalidateAlbums();
		onSaved();
	}

	async function handleDelete() {
		if (deletePending) return;
		setDeleteError(null);
		setDeletePending(true);
		try {
			await deleteAlbum(albumId);
		} catch (error) {
			// Dialog zostaje otwarty — komunikat błędu renderuje się wewnątrz niego.
			setDeleteError(apiErrorMessage(error, DELETE_FAILURE));
			setDeletePending(false);
			return;
		}
		invalidateAlbums();
		onDeleted();
	}

	if (isError) {
		return (
			<p className="py-16 text-center text-muted-foreground">
				Nie znaleziono albumu. Może został usunięty.
			</p>
		);
	}

	return (
		<form onSubmit={handleSave} className="space-y-4">
			<div className="mb-2 flex items-center gap-4">
				{backButton}
				<h1 className="text-2xl font-bold text-foreground">Edytuj album</h1>
				<div className="flex-1" />
			</div>

			{isPending && (
				<div className="space-y-2 py-8" aria-busy="true">
					<Skeleton className="h-4 w-2/3" />
					<Skeleton className="h-4 w-1/3" />
				</div>
			)}

			<div className="space-y-2">
				<Label htmlFor="album-edit-title">Tytuł</Label>
				<Input
					id="album-edit-title"
					value={title}
					onChange={(e) => setTitle(e.target.value)}
					placeholder="np. Wakacje 2026"
					maxLength={MAX_ALBUM_TITLE_LENGTH}
				/>
			</div>

			{saveError && (
				<p role="alert" className="text-sm text-destructive">
					{saveError}
				</p>
			)}

			<div className="space-y-2">
				<Label>Zawartość albumu</Label>
				{data && data.data.items.length > 0 && (
					<div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
						{data.data.items.map((item) => (
							<div
								key={item.id}
								className="relative aspect-square overflow-hidden rounded-md border"
							>
								<img
									src={getImageUrl({
										accountHash: data.meta.imageAccountHash,
										cfImageId: item.ref,
										variant: "thumbnail",
									})}
									alt="Zdjęcie w albumie"
									className="size-full object-cover"
								/>
								<button
									type="button"
									onClick={() => removeExistingItem(item.id)}
									aria-label={`Usuń z albumu: zdjęcie ${item.ref}`}
									className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-destructive text-destructive-foreground opacity-90 transition-opacity hover:opacity-100"
								>
									<IconX className="h-3 w-3" aria-hidden="true" />
								</button>
							</div>
						))}
					</div>
				)}
				{data && data.data.items.length === 0 && (
					<p className="text-sm text-muted-foreground">Album jest jeszcze pusty.</p>
				)}

				<Label>Dodaj nowe</Label>
				<input
					ref={imageInputRef}
					type="file"
					accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
					multiple
					onChange={(e) => handleFilesChange(e.target.files)}
					className="hidden"
				/>
				<Button
					type="button"
					variant="outline"
					className="h-11 w-full sm:h-9"
					onClick={() => imageInputRef.current?.click()}
					title={pendingPhotos.length > 0 ? `${pendingPhotos.length} zdjęć` : "Dodaj zdjęcia"}
				>
					<IconPhotoPlus className="h-5 w-5" aria-hidden="true" />
					Dodaj zdjęcia {pendingPhotos.length > 0 ? `(${pendingPhotos.length})` : ""}
				</Button>

				{pendingPreviews.length > 0 && (
					<div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
						{pendingPreviews.map((preview, index) => (
							<div
								// biome-ignore lint/suspicious/noArrayIndexKey: podgląd statyczny, usuwanie po indeksie
								key={`${preview}-${index}`}
								className="relative aspect-square overflow-hidden rounded-md border"
							>
								<img
									src={preview}
									alt={`Nowe zdjęcie ${index + 1}`}
									className="size-full object-cover"
								/>
								<button
									type="button"
									onClick={() => removePendingPhoto(index)}
									aria-label={`Usuń zdjęcie ${index + 1}`}
									className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-destructive text-destructive-foreground opacity-90 transition-opacity hover:opacity-100"
								>
									<IconX className="h-3 w-3" aria-hidden="true" />
								</button>
							</div>
						))}
					</div>
				)}
			</div>

			<Button type="submit" disabled={!title.trim() || savePending} className="h-11 w-full sm:h-9">
				<Loader loading={savePending} />
				{savePending ? "Zapisywanie..." : "Zapisz zmiany"}
			</Button>

			<div className="rounded-md border border-destructive/30 p-4">
				<p className="mb-2 text-sm text-muted-foreground">
					Usunięcie albumu skasuje zdjęcia dodane bezpośrednio do albumu. Tej operacji nie można
					cofnąć.
				</p>
				<Button
					type="button"
					variant="destructive"
					className="h-11 w-full sm:h-9"
					onClick={() => setDeleteOpen(true)}
				>
					Usuń album
				</Button>
			</div>

			<Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
				<DialogContent className="max-h-[90vh] overflow-y-auto">
					<DialogHeader>
						<DialogTitle>Usuń album</DialogTitle>
						<DialogDescription>
							Czy na pewno chcesz usunąć album „{data?.data?.title ?? ""}"? Zdjęcia dodane
							bezpośrednio do albumu zostaną usunięte z Cloudflare, a pożyczone z postów zostaną na
							miejscu. Tej operacji nie można cofnąć.
						</DialogDescription>
					</DialogHeader>
					{deleteError && (
						<p role="alert" className="text-sm text-destructive">
							{deleteError}
						</p>
					)}
					<DialogFooter className="gap-2 sm:gap-0">
						<Button
							type="button"
							variant="outline"
							onClick={() => setDeleteOpen(false)}
							disabled={deletePending}
						>
							Anuluj
						</Button>
						<Button
							type="button"
							variant="destructive"
							onClick={handleDelete}
							disabled={deletePending}
						>
							<Loader loading={deletePending} />
							{deletePending ? "Usuwanie..." : "Usuń"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</form>
	);
}
