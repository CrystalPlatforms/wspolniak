// SPDX-License-Identifier: AGPL-3.0-or-later

import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useRef } from "react";
import { fetchPost, type PostData, postKeys } from "@/api/posts";
import { EditPostForm } from "@/components/app/edit-post-form";
import { UploadErrorAlert } from "@/components/app/upload-error-alert";
import { type SavePostEditInput, useSavePostEdit } from "@/components/app/use-save-post-edit";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/app/post/$id_/edit")({
	component: EditPostPage,
});

function EditPostPage() {
	const { id } = Route.useParams();
	const { data: response, isLoading } = useQuery({
		queryKey: postKeys.detail(id),
		queryFn: () => fetchPost(id),
	});

	if (isLoading) {
		return (
			<div className="min-h-screen bg-background p-4" aria-busy="true">
				<div className="max-w-2xl space-y-4 pt-6">
					<Skeleton className="h-6 w-36" />
					<Skeleton className="h-24 w-full rounded-lg" />
					<Skeleton className="h-11 w-full rounded-md" />
					<Skeleton className="h-11 w-full rounded-md" />
				</div>
			</div>
		);
	}

	if (!response) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<p className="text-muted-foreground">Post nie został znaleziony</p>
			</div>
		);
	}

	return <EditPostScreen post={response.data} imageAccountHash={response.meta.imageAccountHash} />;
}

/** Ekran edycji z załadowanym postem — hook zapisu potrzebuje posta przy każdym montażu. */
function EditPostScreen({ post, imageAccountHash }: { post: PostData; imageAccountHash: string }) {
	const navigate = useNavigate();
	const { save, isPending, uploadProgress, imageProgress, isSlowUpload, isError, error } =
		useSavePostEdit(post);
	// Ostatni input trzymany do ręcznego ponowienia (issue #135) — forma po błędzie
	// trzyma stan, ale retry z Alertu musi mieć dane, którymi wołamy save.
	const lastInputRef = useRef<SavePostEditInput | null>(null);

	// Zapis edycji NIE czeka na pełny pasek: wraca do posta od razu po zapisie.
	const startSave = (input: SavePostEditInput) => {
		lastInputRef.current = input;
		void save(input);
	};

	return (
		<div className="max-w-2xl bg-background px-4 py-6 pb-50 sm:pb-6">
			{isError && (
				<UploadErrorAlert
					error={error}
					onRetry={() => {
						const last = lastInputRef.current;
						if (last) startSave(last);
					}}
					retryDisabled={isPending}
				/>
			)}

			<EditPostForm
				description={post.description}
				existingImages={post.images.map((img) => ({ id: img.id, cfImageId: img.cfImageId }))}
				imageAccountHash={imageAccountHash}
				initialPoll={post.poll}
				initialLocation={post.location}
				initialFiles={post.files}
				initialVideos={post.videos}
				onSubmit={startSave}
				isSubmitting={isPending}
				uploadProgress={uploadProgress}
				imageProgress={imageProgress}
				isSlowUpload={isSlowUpload}
				onBack={() => navigate({ to: "/app/post/$id", params: { id: post.id } })}
			/>
		</div>
	);
}
