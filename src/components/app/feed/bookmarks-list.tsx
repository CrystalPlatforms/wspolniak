// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconBookmark } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { bookmarkKeys, fetchBookmarks } from "@/api/bookmarks";
import { PostCard } from "@/components/app/feed/post-card";
import { PENDING_SKELETONS, PostCardSkeleton } from "@/components/app/shared/post-card-skeleton";
import type { Role } from "@/db/identity/table";

interface BookmarksListProps {
	currentUserId: string;
	currentUserRole: Role;
}

/**
 * Lista zapisanych postów (Biblioteka). Renderuje te same PostCard co feed, dzięki czemu
 * Biblioteka wygląda identycznie (reakcje, komentarze, zakładka). Hash konta zdjęć pochodzi
 * z odpowiedzi API (meta), sesja z propsów — dla uprawnień PostActions w PostCard.
 */
export function BookmarksList({ currentUserId, currentUserRole }: BookmarksListProps) {
	const { data, isPending } = useQuery({
		queryKey: bookmarkKeys.list(),
		queryFn: fetchBookmarks,
	});

	if (isPending) {
		// Mirror feedu (#147): szkielety kart zamiast centrowanego loadera.
		return (
			<div className="space-y-6" aria-busy="true">
				{Array.from({ length: PENDING_SKELETONS }, (_, index) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: statyczna lista dekoracyjna o stałej długości
					<PostCardSkeleton key={index} />
				))}
			</div>
		);
	}

	if (!data || data.data.length === 0) {
		return (
			<div className="flex flex-col items-center gap-3 py-16 text-center text-muted-foreground">
				<IconBookmark className="size-12" aria-hidden="true" />
				<p>Nie masz jeszcze zapisanych postów. Kliknij 🔖 przy poście, aby go zapisać.</p>
			</div>
		);
	}

	return (
		<div className="space-y-6">
			{data.data.map((post) => (
				<PostCard
					key={post.id}
					post={post}
					imageAccountHash={data.meta.imageAccountHash}
					currentUserId={currentUserId}
					currentUserRole={currentUserRole}
				/>
			))}
		</div>
	);
}
