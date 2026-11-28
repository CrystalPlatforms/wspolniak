// SPDX-License-Identifier: AGPL-3.0-or-later
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { albumKeys, createAlbum } from "@/api/albums";
import { NewAlbumForm, type NewAlbumSubmitData } from "@/components/app/new-album-form";
import { UploadErrorAlert } from "@/components/app/upload-error-alert";
import { UploadFlowError, uploadImages } from "@/images/upload";

const CREATE_FAILURE = "Nie udało się utworzyć albumu";

export const Route = createFileRoute("/app/new-album")({
	component: NewAlbumPage,
});

/**
 * Tworzenie albumu jako podstrona (reviza #187): zdjęcia → CF Images,
 * POST /api/app/albums, odświeżenie listy i powrót do /app/albums.
 */
function NewAlbumPage() {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [isError, setIsError] = useState(false);
	const [error, setError] = useState<Error | null>(null);
	// Ostatni input do ponowienia z Alertu (wzorzec /app/new, issue #135).
	const lastInputRef = useRef<NewAlbumSubmitData | null>(null);

	async function publishAlbum(input: NewAlbumSubmitData) {
		lastInputRef.current = input;
		setError(null);
		setIsSubmitting(true);
		try {
			const photoIds = await uploadImages(input.files);
			await createAlbum({ title: input.title, photoIds });

			queryClient.invalidateQueries({ queryKey: albumKeys.all });
			await navigate({ to: "/app/albums" });
		} catch (e) {
			// Upload ma własne polskie komunikaty i diagnostykę (UploadFlowError) — przechodzą bez zmian.
			setError(e instanceof UploadFlowError ? e : new Error(CREATE_FAILURE));
			setIsError(true);
			setIsSubmitting(false);
		}
	}

	return (
		<div className="max-w-2xl bg-background px-4 py-6 pb-50 sm:pb-6">
			<UploadErrorAlert
				error={isError ? error : null}
				onRetry={async () => {
					const input = lastInputRef.current;
					if (input) await publishAlbum(input);
				}}
				retryDisabled={isSubmitting}
			/>
			<NewAlbumForm
				onSubmit={publishAlbum}
				isSubmitting={isSubmitting}
				onBack={() => navigate({ to: "/app/albums" })}
			/>
		</div>
	);
}
