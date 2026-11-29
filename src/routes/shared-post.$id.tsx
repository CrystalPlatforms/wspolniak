// SPDX-License-Identifier: AGPL-3.0-or-later
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { fetchSharedPost, sharedPostKeys } from "@/api/public-posts";
import { MarkdownText } from "@/components/app/shared/markdown-text";
import { formatPostDate } from "@/components/app/shared/post-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getImageUrl } from "@/images/client";

export const Route = createFileRoute("/shared-post/$id")({
	component: SharedPostPage,
});

function SharedPostPage() {
	const { id } = Route.useParams();
	const { data: response, isLoading } = useQuery({
		queryKey: sharedPostKeys.detail(id),
		queryFn: () => fetchSharedPost(id),
	});

	if (isLoading) {
		return (
			<div className="min-h-screen bg-background p-6" aria-busy="true">
				<div className="mx-auto max-w-2xl space-y-4">
					<div className="flex items-center gap-2">
						<Skeleton className="size-10 rounded-full" />
						<Skeleton className="h-4 w-32" />
					</div>
					<Skeleton className="h-4 w-full" />
					<Skeleton className="h-4 w-2/3" />
					<Skeleton className="aspect-video w-full rounded-lg" />
				</div>
			</div>
		);
	}

	if (!response?.data) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<p className="text-muted-foreground">Post nie został znaleziony</p>
			</div>
		);
	}

	const post = response.data;

	return (
		<div className="min-h-screen bg-background">
			<div className="mx-auto max-w-2xl px-4 py-8">
				<article className="space-y-4">
					<div className="flex items-center gap-2">
						<span className="font-semibold text-foreground">{post.author.name}</span>
						<time className="text-sm text-muted-foreground" dateTime={post.createdAt}>
							{formatPostDate(post.createdAt)}
						</time>
					</div>

					{post.description && (
						<MarkdownText text={post.description} className="break-words text-foreground" />
					)}

					{post.images.length > 0 && (
						<div className="space-y-2">
							{post.images.map((image) => {
								const src = getImageUrl({
									accountHash: response.meta.imageAccountHash,
									cfImageId: image.cfImageId,
									variant: "public",
								});
								return (
									<div key={image.id}>
										<img
											src={src}
											alt={`Zdjęcie ${image.displayOrder + 1}`}
											className="w-full rounded-lg"
											loading="lazy"
										/>
									</div>
								);
							})}
						</div>
					)}
				</article>

				<div className="mt-8 text-center">
					<p className="text-sm text-muted-foreground">
						Udostępnione przez <strong className="text-foreground">{post.author.name}</strong>
					</p>
				</div>
			</div>
		</div>
	);
}
