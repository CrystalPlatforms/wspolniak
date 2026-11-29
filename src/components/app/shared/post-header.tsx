// SPDX-License-Identifier: AGPL-3.0-or-later
import { IconPinned } from "@tabler/icons-react";
import type { PostData } from "@/api/posts";
import { BookmarkButton } from "@/components/app/posts/bookmark-button";
import { PostActions } from "@/components/app/posts/post-actions";
import { PostWhoReacted } from "@/components/app/reactions/post-who-reacted";
import { type Actor, canEditPost, canPinPost } from "@/core/authorization";
import { cn } from "@/lib/utils";

/** Pinezka przypiętego posta w lewym górnym rogu karty (karta musi być `relative`). */
export function PinnedBadge({ pinned }: { pinned?: boolean }) {
	if (!pinned) return null;
	return (
		<span
			role="img"
			aria-label="Przypięty post"
			className="absolute -top-2 -left-2 flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground shadow"
		>
			<IconPinned className="size-4" aria-hidden="true" />
		</span>
	);
}

const MINUTE = 60_000;

/** Czas względny dla karty feedu: „przed chwilą", „5 min temu", „3 godz. temu", „2 dn. temu", dalej — sama data. */
export function formatRelativeTime(isoDate: string, now: Date = new Date()): string {
	const date = new Date(isoDate);
	const diffMin = Math.floor((now.getTime() - date.getTime()) / MINUTE);

	if (diffMin < 1) return "przed chwilą";
	if (diffMin < 60) return `${diffMin} min temu`;
	const diffHours = Math.floor(diffMin / 60);
	if (diffHours < 24) return `${diffHours} godz. temu`;
	const diffDays = Math.floor(diffHours / 24);
	if (diffDays < 7) return `${diffDays} dn. temu`;

	return date.toLocaleDateString("pl-PL");
}

/** Pełna data z godziną dla widoku posta i publicznej strony posta. */
export function formatPostDate(isoDate: string): string {
	return new Date(isoDate).toLocaleDateString("pl-PL", {
		day: "numeric",
		month: "long",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
}

interface PostHeaderProps {
	post: Pick<PostData, "id" | "authorId" | "createdAt" | "author" | "pinned">;
	/** Widz — własny post albo admin widzi menu „...". */
	actor: Actor;
	/** Czas pod nazwą autora; format wybiera rodzic (względny w feedzie, pełny w poście). */
	timeLabel: string;
	/** Przycisk „Zapisz do Biblioteki"; rodzic może odsunąć jego montaż do wejścia w widok (#247). */
	showBookmark?: boolean;
	onDeleted?: () => void;
	className?: string;
}

/** Nagłówek karty posta: autor, czas oraz zapis do Biblioteki, „Kto zareagował" i menu akcji. */
export function PostHeader({
	post,
	actor,
	timeLabel,
	showBookmark = true,
	onDeleted,
	className,
}: PostHeaderProps) {
	const canManage = canEditPost(actor, post);

	return (
		<div className={cn("flex items-center gap-2", className)}>
			<span className="font-semibold text-foreground">{post.author.name}</span>
			<time className="text-sm text-muted-foreground" dateTime={post.createdAt}>
				{timeLabel}
			</time>
			<div className="ml-auto flex items-center gap-1">
				{showBookmark && <BookmarkButton postId={post.id} />}
				<PostWhoReacted target={{ kind: "post", postId: post.id }} />
				{canManage && (
					<PostActions
						postId={post.id}
						canPin={canPinPost(actor)}
						pinned={post.pinned}
						onDeleted={onDeleted}
					/>
				)}
			</div>
		</div>
	);
}
