// SPDX-License-Identifier: AGPL-3.0-or-later
import { IconRotate2 } from "@tabler/icons-react";
import type { PostData } from "@/api/posts";
import { PostCard } from "@/components/app/feed/post-card";
import { PENDING_SKELETONS, PostCardSkeleton } from "@/components/app/shared/post-card-skeleton";
import { Loader } from "@/components/ui/loader";
import type { Role } from "@/db/identity/table";

interface FeedProps {
	posts: PostData[];
	imageAccountHash: string;
	currentUserId: string;
	currentUserRole: Role;
	hasNextPage?: boolean;
	isFetchingNextPage?: boolean;
	onLoadMore?: () => void;
	/** Pierwsza strona danych jeszcze leci (#145) — szkielety zamiast mylącego „Brak postów". */
	isPending?: boolean;
}

export function Feed({
	posts,
	imageAccountHash,
	currentUserId,
	currentUserRole,
	hasNextPage,
	isFetchingNextPage,
	onLoadMore,
	isPending = false,
}: FeedProps) {
	if (isPending) {
		return (
			<div className="space-y-6" aria-busy="true">
				{Array.from({ length: PENDING_SKELETONS }, (_, index) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: statyczna lista dekoracyjna o stałej długości
					<PostCardSkeleton key={index} />
				))}
			</div>
		);
	}

	if (posts.length === 0) {
		return (
			<div className="py-12 text-center">
				<p className="text-muted-foreground">Brak postów</p>
			</div>
		);
	}

	return (
		<div className="space-y-6">
			{posts.map((post) => (
				<PostCard
					key={post.id}
					post={post}
					imageAccountHash={imageAccountHash}
					currentUserId={currentUserId}
					currentUserRole={currentUserRole}
				/>
			))}

			<div>
				{isFetchingNextPage && (
					<div className="flex items-center justify-center py-4">
						<Loader loading size={6} />
					</div>
				)}
				{hasNextPage && !isFetchingNextPage && (
					<div className="flex justify-center py-4">
						<button
							type="button"
							onClick={onLoadMore}
							className="inline-flex items-center gap-2 rounded-lg border border-border px-6 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-accent"
						>
							<IconRotate2 className="h-4 w-4" aria-hidden="true" />
							Załaduj więcej
						</button>
					</div>
				)}
				{!hasNextPage && posts.length > 0 && !isFetchingNextPage && (
					<p className="py-4 text-center text-muted-foreground">Koniec</p>
				)}
			</div>
		</div>
	);
}
