// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconDownload, IconPhoto } from "@tabler/icons-react";
import type { PostData } from "@/api/posts";
import { AddToAlbumButton } from "@/components/app/albums/add-to-album-button";
import { PostRichContent } from "@/components/app/posts/post-rich-content";
import { EmojiReactions } from "@/components/app/reactions/emoji-reactions";
import { FadeImage } from "@/components/app/shared/fade-image";
import { ImageLightbox } from "@/components/app/shared/image-lightbox";
import { LazyVideoDialog } from "@/components/app/shared/lazy-video-dialog";
import { MarkdownText } from "@/components/app/shared/markdown-text";
import { formatPostDate, PinnedBadge, PostHeader } from "@/components/app/shared/post-header";
import {
	imageDownloadFilename,
	usePostLightbox,
	usePostVideoDialog,
} from "@/components/app/shared/post-media";
import { VideoPosterButton } from "@/components/app/shared/video-poster-button";
import type { Role } from "@/db/identity/table";
import { getImageUrl } from "@/images/client";
import { downloadImage } from "@/lib/download-image";

interface PostViewProps {
	post: PostData;
	imageAccountHash: string;
	currentUserId: string;
	currentUserRole: Role;
	onDeleted?: () => void;
	/** Otwarcie/zamknięcie lightboxa — strona chowa wtedy górny pasek. */
	onLightboxChange?: (open: boolean) => void;
}

/** Pełny widok posta: nagłówek z akcjami, opis, treść bogata, zdjęcia z pobieraniem i wideo. */
export function PostView({
	post,
	imageAccountHash,
	currentUserId,
	currentUserRole,
	onDeleted,
	onLightboxChange,
}: PostViewProps) {
	const { openImage, lightbox } = usePostLightbox(post, imageAccountHash, {
		addToAlbum: true,
		onOpenChange: onLightboxChange,
	});
	const { video: dialogVideo, openVideo, close: closeVideo } = usePostVideoDialog();

	return (
		<article
			className={`relative space-y-4 rounded-lg border bg-card p-4 ${
				post.pinned ? "border-2 border-primary" : "border-border"
			}`}
		>
			<PinnedBadge pinned={post.pinned} />
			<PostHeader
				post={post}
				actor={{ userId: currentUserId, role: currentUserRole }}
				timeLabel={formatPostDate(post.createdAt)}
				onDeleted={onDeleted}
			/>

			{post.description && (
				<MarkdownText text={post.description} className="break-words text-foreground" />
			)}

			<PostRichContent
				postId={post.id}
				poll={post.poll}
				location={post.location}
				files={post.files}
			/>

			<div className="flex items-center gap-2">
				<EmojiReactions target={{ kind: "post", postId: post.id }} />
			</div>

			<div className="space-y-2">
				{post.images.map((image, index) => {
					const src = getImageUrl({
						accountHash: imageAccountHash,
						cfImageId: image.cfImageId,
						variant: "public",
					});
					return (
						<div key={image.id} className="group relative">
							<button
								type="button"
								onClick={() => openImage(index)}
								// min-h rezerwuje slot zanim zdjęcie poda własne proporcje —
								// wariant public zachowuje naturalny aspect (fit), więc dokładna
								// rezerwacja wymagałaby wymiarów w DB (poza planem #146, zero migracji)
								className="relative block min-h-48 w-full overflow-hidden rounded-lg"
								aria-label={`Otwórz zdjęcie ${image.displayOrder + 1}`}
							>
								<FadeImage
									src={src}
									alt={`Zdjęcie ${image.displayOrder + 1}`}
									className="w-full rounded-lg"
								/>
							</button>
							<div className="absolute right-2 bottom-2 flex gap-2 opacity-0 transition-opacity group-hover:opacity-100">
								<AddToAlbumButton
									itemRef={image.cfImageId}
									ariaLabel={`Dodaj zdjęcie ${image.displayOrder + 1} do albumu`}
									className="flex items-center gap-1 rounded-full bg-background/80 p-2 text-foreground backdrop-blur-sm transition-colors hover:bg-background"
								>
									<IconPhoto className="h-5 w-5" aria-hidden="true" />
									<span className="hidden pr-1 text-sm sm:inline">Dodaj do albumu</span>
								</AddToAlbumButton>
								<button
									type="button"
									onClick={() => downloadImage(src, imageDownloadFilename(image.id))}
									className="rounded-full bg-background/80 p-2 text-foreground backdrop-blur-sm transition-colors hover:bg-background"
									aria-label={`Pobierz zdjęcie ${image.displayOrder + 1}`}
								>
									<IconDownload className="h-5 w-5" aria-hidden="true" />
								</button>
							</div>
						</div>
					);
				})}
			</div>

			{post.videos.length > 0 && (
				<div className="space-y-2">
					{post.videos.map((video) => (
						<VideoPosterButton key={video.youtubeVideoId} video={video} onOpen={openVideo} />
					))}
				</div>
			)}

			<ImageLightbox {...lightbox} />

			<LazyVideoDialog video={dialogVideo} onClose={closeVideo} />
		</article>
	);
}
