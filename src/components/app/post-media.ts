// SPDX-License-Identifier: AGPL-3.0-or-later

import { useCallback, useEffect, useMemo, useState } from "react";
import type { PostData } from "@/api/posts";
import { getImageUrl } from "@/images/client";
import type { VideoDialogData } from "./video-player-dialog";

/** Zdjęcie lightboxa; `cfImageId` jest, gdy zdjęcie można dodać do albumu (#171). */
export interface LightboxImage {
	id: string;
	src: string;
	alt: string;
	cfImageId?: string;
}

/** Nazwa pliku pobieranego zdjęcia — ta sama z lightboxa i spod zdjęcia w poście. */
export function imageDownloadFilename(imageId: string): string {
	return `wspolniak-${imageId}.jpg`;
}

function toLightboxImages(
	images: PostData["images"],
	imageAccountHash: string,
	addToAlbum: boolean,
): LightboxImage[] {
	return images.map((image) => ({
		id: image.id,
		src: getImageUrl({
			accountHash: imageAccountHash,
			cfImageId: image.cfImageId,
			variant: "public",
		}),
		alt: `Zdjęcie ${image.displayOrder + 1}`,
		cfImageId: addToAlbum ? image.cfImageId : undefined,
	}));
}

interface PostLightboxOptions {
	/** Lightbox w widoku posta oferuje „Dodaj do albumu"; feed i albumy nie. */
	addToAlbum?: boolean;
	/** Sygnał dla strony (np. chowa pasek nad lightboxem). */
	onOpenChange?: (open: boolean) => void;
}

/** Lightbox zdjęć posta: `openImage(index)` otwiera kadr, null = zamknięty. */
export function usePostLightbox(
	post: Pick<PostData, "images">,
	imageAccountHash: string,
	{ addToAlbum = false, onOpenChange }: PostLightboxOptions = {},
) {
	const [index, setIndex] = useState<number | null>(null);
	const open = index !== null;
	const close = useCallback(() => setIndex(null), []);
	const images = useMemo(
		() => toLightboxImages(post.images, imageAccountHash, addToAlbum),
		[post.images, imageAccountHash, addToAlbum],
	);

	useEffect(() => {
		onOpenChange?.(open);
	}, [open, onOpenChange]);

	return {
		openImage: setIndex,
		lightbox: { images, initialIndex: index ?? 0, open, onClose: close },
	};
}

/** Player wideo w dialogu: `openVideo(video)` otwiera, null = zamknięty (#198). */
export function usePostVideoDialog() {
	const [video, setVideo] = useState<VideoDialogData | null>(null);
	const close = useCallback(() => setVideo(null), []);
	return { video, openVideo: setVideo, close };
}
