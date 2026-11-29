// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconPhoto } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { albumKeys, albumZipUrl, fetchAlbum, removeAlbumItem, updateAlbum } from "@/api/albums";
import { apiErrorMessage } from "@/api/client";
import { AlbumActionsMenu } from "@/components/app/albums/album-actions-menu";
import { AlbumItemMenu } from "@/components/app/albums/album-item-menu";
import { ImageLightbox } from "@/components/app/shared/image-lightbox";
import { Skeleton } from "@/components/ui/skeleton";
import { getImageUrl } from "@/images/client";

const NO_ACCESS = "Brak uprawnień do zarządzania tym albumem";
const SET_COVER_FAILURE = { forbidden: NO_ACCESS, fallback: "Nie udało się ustawić okładki" };
const REMOVE_ITEM_FAILURE = {
	forbidden: NO_ACCESS,
	fallback: "Nie udało się usunąć elementu z albumu",
};

interface AlbumViewProps {
	albumId: string;
	/** Sesja — akcje zarządzania tylko dla twórcy/admina (#173). */
	currentUserId: string;
	currentUserRole: string;
	/**
	 * Reviza #187: slot na przycisk wstecz — tytuł stoi w JEDNEJ linii
	 * ze strzałką i akcjami nagłówka.
	 */
	backButton?: ReactNode;
}

/**
 * Widok pojedynczego albumu (#170): siatka zdjęć w kolejności dodawania;
 * klik na zdjęcie otwiera istniejący ImageLightbox (zoom, swipe). Od #173
 * twórca/admin ma menu „⋯" w nagłówku (zmiana nazwy, usunięcie albumu)
 * oraz menu per element (okładka / usuń z albumu).
 */
export function AlbumView({ albumId, currentUserId, currentUserRole, backButton }: AlbumViewProps) {
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const { data, isPending, isError } = useQuery({
		queryKey: albumKeys.detail(albumId),
		queryFn: () => fetchAlbum(albumId),
	});
	const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
	const isAdmin = currentUserRole === "admin";

	function invalidateAlbums() {
		return queryClient.invalidateQueries({ queryKey: albumKeys.all });
	}
	function reportFailure(messages: { forbidden: string; fallback: string }) {
		return (error: unknown) => toast.error(apiErrorMessage(error, messages));
	}

	const setCoverMutation = useMutation({
		mutationFn: (itemId: string) => updateAlbum(albumId, { coverItemId: itemId }),
		onSuccess: invalidateAlbums,
		onError: reportFailure(SET_COVER_FAILURE),
	});

	const removeItemMutation = useMutation({
		mutationFn: (itemId: string) => removeAlbumItem(albumId, itemId),
		onSuccess: invalidateAlbums,
		onError: reportFailure(REMOVE_ITEM_FAILURE),
	});

	if (isPending) {
		return (
			<div className="grid grid-cols-3 gap-2" aria-busy="true">
				{[0, 1, 2].map((i) => (
					<Skeleton key={i} className="aspect-square rounded-lg" />
				))}
			</div>
		);
	}

	if (isError || !data) {
		return (
			<p className="py-16 text-center text-muted-foreground">
				Nie znaleziono albumu. Może został usunięty.
			</p>
		);
	}

	const album = data.data;
	const imageAccountHash = data.meta.imageAccountHash;
	const canManage = album.creatorId === currentUserId || isAdmin;
	const photoTotal = album.items.length;
	const lightboxImages = album.items.map((item, index) => ({
		id: item.id,
		src: getImageUrl({ accountHash: imageAccountHash, cfImageId: item.ref, variant: "public" }),
		alt: `Zdjęcie ${index + 1}`,
	}));

	return (
		<div>
			<div className="mb-6">
				<div className="flex flex-wrap items-center gap-2">
					{backButton}
					<h1 className="text-2xl font-bold text-foreground">{album.title}</h1>
					<div className="flex-1" />
					<AlbumActionsMenu
						onEdit={
							canManage
								? () => navigate({ to: "/app/albums/$id/edit", params: { id: albumId } })
								: undefined
						}
						zipUrl={photoTotal > 0 ? albumZipUrl(albumId) : null}
						triggerClassName="size-10"
						iconClassName="size-6"
					/>
				</div>
				<p className="mt-1 text-sm text-muted-foreground">
					{photoTotal} {photoTotal === 1 ? "zdjęcie" : "zdjęć"}
				</p>
			</div>

			{album.items.length === 0 && (
				<div className="flex flex-col items-center gap-3 py-16 text-center text-muted-foreground">
					<IconPhoto className="size-10" aria-hidden="true" />
					<p>Ten album jest pusty.</p>
				</div>
			)}

			<div className="grid grid-cols-3 gap-2">
				{album.items.map((item, index) => (
					<div key={item.id} className="relative">
						<button
							type="button"
							onClick={() => setLightboxIndex(index)}
							className="relative block aspect-square overflow-hidden rounded-lg border bg-muted"
							aria-label={`Otwórz zdjęcie ${index + 1}`}
						>
							<img
								src={getImageUrl({
									accountHash: imageAccountHash,
									cfImageId: item.ref,
									variant: "thumbnail",
								})}
								alt={`Zdjęcie ${index + 1}`}
								className="size-full object-cover"
							/>
						</button>
						{canManage && (
							<div className="absolute right-1 top-1">
								<AlbumItemMenu
									isCurrentCover={album.coverItemId === item.id}
									onSetCover={() => setCoverMutation.mutate(item.id)}
									onRemove={() => removeItemMutation.mutate(item.id)}
								/>
							</div>
						)}
					</div>
				))}
			</div>

			<ImageLightbox
				images={lightboxImages}
				initialIndex={lightboxIndex ?? 0}
				open={lightboxIndex !== null}
				onClose={() => setLightboxIndex(null)}
			/>
		</div>
	);
}
