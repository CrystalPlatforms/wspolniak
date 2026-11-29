// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconExternalLink, IconMessageCircle } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import type { PostData } from "@/api/posts";
import { PostRichContent } from "@/components/app/posts/post-rich-content";
import { EmojiReactions } from "@/components/app/reactions/emoji-reactions";
import { ReactionChips } from "@/components/app/reactions/reaction-chips";
import { FadeImage } from "@/components/app/shared/fade-image";
import { ImageLightbox } from "@/components/app/shared/image-lightbox";
import { LazyVideoDialog } from "@/components/app/shared/lazy-video-dialog";
import { MarkdownText } from "@/components/app/shared/markdown-text";
import {
	SkeletonDescription,
	SkeletonHeader,
	SkeletonMeta,
} from "@/components/app/shared/post-card-skeleton";
import { formatRelativeTime, PinnedBadge, PostHeader } from "@/components/app/shared/post-header";
import { usePostLightbox, usePostVideoDialog } from "@/components/app/shared/post-media";
import { VideoPosterButton } from "@/components/app/shared/video-poster-button";
import { useBootSequence } from "@/components/app/shell/boot-sequence";
import type { Role } from "@/db/identity/table";
import { getImageUrl } from "@/images/client";
import { useInView } from "@/lib/use-in-view";

const MAX_FEED_IMAGES = 2;

/** Etapy choreografii karty (#145): nagłówek+opis → reakcje+komentarze → media. */
const POST_CARD_STAGES = ["text", "reactions", "photos"] as const;
type PostCardStage = (typeof POST_CARD_STAGES)[number];

interface PostCardProps {
	post: PostData;
	imageAccountHash: string;
	currentUserId: string;
	currentUserRole: Role;
}

/**
 * Pojedyncza karta posta — współdzielona przez feed i Bibliotekę (#127).
 * Hermetyzuje własny lightbox i player wideo, by rodzic (Feed / BookmarksList)
 * był prostym mapem. Od #145 zarządza też sekwencją odsłaniania (useBootSequence):
 * zimny start pokazuje szkielety etapów, warm (nawigacja kliencka) — pełną treść od razu.
 * Zdjęcia pobierają się równolegle od montażu (lazy); placeholder wygasa
 * płynnym fade'em (#146), gdy zdjęcie jest załadowane ORAZ etap reactions
 * już widoczny (kolejność wymuszona).
 */
export function PostCard({
	post,
	imageAccountHash,
	currentUserId,
	currentUserRole,
}: PostCardProps) {
	const [loadedImages, setLoadedImages] = useState<ReadonlySet<string>>(() => new Set());

	// Lazy loading #247: article obserwowany IntersectionObserverem — sekcje, które
	// fetchują (EmojiReactions, BookmarkButton), montują się dopiero, gdy karta
	// wejdzie w widok. Karty pod foldem nie wysyłają 2 zapytań sieciowych na kartę.
	const { ref: cardRef, inView: cardInView } = useInView<HTMLElement>();
	const { openImage, lightbox } = usePostLightbox(post, imageAccountHash);
	const { video: dialogVideo, openVideo, close: closeVideo } = usePostVideoDialog();

	const visibleImages = post.images.slice(0, MAX_FEED_IMAGES);
	const remaining = post.images.length - MAX_FEED_IMAGES;

	const allImagesLoaded = visibleImages.length === 0 || loadedImages.size >= visibleImages.length;
	const visible = useBootSequence<PostCardStage>(POST_CARD_STAGES, {
		text: true,
		reactions: true,
		photos: allImagesLoaded,
	});

	const registerImageLoad = (imageId: string) => {
		setLoadedImages((prev) => {
			if (prev.has(imageId)) return prev;
			const next = new Set(prev);
			next.add(imageId);
			return next;
		});
	};

	return (
		<article
			ref={cardRef}
			className={`relative rounded-lg border bg-card p-4 ${
				post.pinned ? "border-2 border-primary" : "border-border"
			}`}
		>
			<PinnedBadge pinned={post.pinned} />

			{visible.text ? (
				<>
					<PostHeader
						post={post}
						actor={{ userId: currentUserId, role: currentUserRole }}
						timeLabel={formatRelativeTime(post.createdAt)}
						showBookmark={cardInView}
						className="mb-2"
					/>

					{post.description && (
						<MarkdownText text={post.description} className="mb-3 break-words text-foreground" />
					)}

					<PostRichContent
						postId={post.id}
						poll={post.poll}
						location={post.location}
						files={post.files}
						className="mb-3 space-y-3"
					/>
				</>
			) : (
				<>
					<SkeletonHeader />
					{post.description !== null && <SkeletonDescription />}
				</>
			)}

			{visibleImages.length > 0 && (
				<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
					{visibleImages.map((image, index) => {
						const showOverlay = index === 1 && remaining > 0;
						const mediaVisible = visible.reactions && loadedImages.has(image.id);
						return (
							<button
								key={image.id}
								type="button"
								onClick={() => openImage(index)}
								className="relative overflow-hidden rounded-md"
							>
								<FadeImage
									src={getImageUrl({
										accountHash: imageAccountHash,
										cfImageId: image.cfImageId,
										variant: "thumbnail",
									})}
									alt={`Zdjęcie ${image.displayOrder + 1}`}
									className="aspect-square w-full object-cover transition-transform hover:scale-105"
									reveal={mediaVisible}
									onImageLoad={() => registerImageLoad(image.id)}
								/>
								{showOverlay && mediaVisible && (
									<span className="absolute inset-0 flex items-center justify-center bg-black/50 text-lg font-semibold text-white">
										+{remaining} więcej
									</span>
								)}
							</button>
						);
					})}
				</div>
			)}

			{visible.photos && post.videos.length > 0 && (
				<div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
					{post.videos.map((video) => (
						<VideoPosterButton key={video.youtubeVideoId} video={video} onOpen={openVideo} />
					))}
				</div>
			)}

			{visible.reactions ? <PostCardMeta post={post} cardInView={cardInView} /> : <SkeletonMeta />}

			{lightbox.images.length > 0 && <ImageLightbox {...lightbox} />}

			{/* Miniatura otwiera player w dialogu — bez inline playback na karcie (Video v2 F4 #198). */}
			<LazyVideoDialog video={dialogVideo} onClose={closeVideo} />
		</article>
	);
}

interface PostCardMetaProps {
	post: PostData;
	cardInView: boolean;
}

/**
 * Dolny rząd karty (etap reactions): licznik komentarzy, picker reakcji,
 * chipsy liczników (top 3/2) i „Otwórz pełny post". Wydzielony, by PostCard
 * nie puchł w złożoności; sekcje fetchujące montują się dopiero w widoku.
 */
function PostCardMeta({ post, cardInView }: PostCardMetaProps) {
	return (
		<div className="mt-3 flex items-center justify-between">
			{/* gap-4: picker reakcji wyraźnie odstaje od przycisku komentarzy (reviza usera). */}
			<div className="flex items-center gap-4">
				<Link
					to="/app/post/$id"
					params={{ id: post.id }}
					hash="comments"
					className="flex items-center gap-1.5 rounded-md px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground sm:gap-1 sm:px-2 sm:py-1"
				>
					<IconMessageCircle className="size-6 sm:size-4" aria-hidden="true" />
					{post.commentCount}
				</Link>
				{cardInView && <EmojiReactions target={{ kind: "post", postId: post.id }} />}
				{cardInView && <ReactionChips target={{ kind: "post", postId: post.id }} />}
			</div>
			<Link
				to="/app/post/$id"
				params={{ id: post.id }}
				className="flex items-center gap-1.5 rounded-md px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground sm:gap-1 sm:px-2 sm:py-1"
				aria-label="Otwórz pełny post"
			>
				<IconExternalLink className="size-6 sm:size-4" aria-hidden="true" />
				<span className="sm:hidden">Otwórz</span>
				<span className="hidden sm:inline">Otwórz pełny post</span>
			</Link>
		</div>
	);
}
