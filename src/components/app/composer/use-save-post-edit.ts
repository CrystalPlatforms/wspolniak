// SPDX-License-Identifier: AGPL-3.0-or-later
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { ApiError, apiErrorMessage } from "@/api/client";
import { deletePostImage, type PostData, postKeys, updatePost } from "@/api/posts";
import {
	type ComposerVideo,
	type MediaItem,
	newPostFiles,
	type PostFileItem,
} from "@/components/app/composer/composer-rules";
import { useComposerSubmitState } from "@/components/app/composer/use-composer-submit-state";
import {
	uploadPostFiles,
	uploadVideoPlan,
	type VideoPublishProgress,
} from "@/components/app/composer/use-publish-post";
import type { Mention } from "@/components/app/shared/mention-input";
import type { PostFileMeta } from "@/db/post-files/schema";
import type { PostLocationPayload, PostVideoEntry, UpdatePostRequest } from "@/db/posts/schema";
import { type ImageUploadProgress, UploadFlowError, uploadImages } from "@/images/upload";

/** Stan edytowanego posta tak, jak widzi go kompozytor: siatka, listy i pola po zmianach. */
export interface SavePostEditInput {
	description: string;
	mentions: Mention[];
	/** Siatka zdjęć w kolejności: istniejące (`existingId`) + nowe pliki. */
	media: MediaItem[];
	/** Wideo w kolejności odtwarzania: istniejące wpisy + nowe do wgrania. */
	videos: ComposerVideo[];
	/** Pliki w kolejności: istniejące + nowe. */
	files: PostFileItem[];
	/** undefined = nietknięta (pole nie leci), null = usunięta, obiekt = nowa. */
	location: PostLocationPayload | null | undefined;
}

export interface SavePostEditProgress {
	onImageProgress?: (p: ImageUploadProgress) => void;
	onSlowLink?: () => void;
	onVideoProgress?: (p: VideoPublishProgress) => void;
}

interface UploadedParts {
	cfImageIds: string[];
	fileMetas: PostFileMeta[];
	videos: PostVideoEntry[];
}

/**
 * Body JEDNEGO PATCH-a z siatki kompozytora i stanu posta. Pola, których nikt
 * nie ruszył, nie lecą wcale (serwer: brak pola = bez zmian): `imageOrder`
 * tylko przy nowych zdjęciach albo zmianie kolejności istniejących, `files`
 * tylko przy zmianie listy, `location` tylko gdy dotknięta. Nowe zdjęcia są
 * adresowane po `cfImageId` — id ich wierszy powstaje dopiero na serwerze.
 */
export function planPostPatch(
	post: PostData,
	input: SavePostEditInput,
	uploaded: UploadedParts,
): UpdatePostRequest {
	const keptImageIds = new Set(
		input.media.flatMap((item) => (item.existingId ? [item.existingId] : [])),
	);
	const imageOrder: string[] = [];
	let nextNewImage = 0;
	for (const item of input.media) {
		if (item.existingId) {
			imageOrder.push(item.existingId);
			continue;
		}
		const cfImageId = uploaded.cfImageIds[nextNewImage];
		if (cfImageId) imageOrder.push(cfImageId);
		nextNewImage++;
	}
	const postOrder = post.images.flatMap((image) => (keptImageIds.has(image.id) ? [image.id] : []));
	const orderChanged = uploaded.cfImageIds.length > 0 || imageOrder.join() !== postOrder.join();

	const keptFileMetas = input.files.flatMap((item) =>
		item.kind === "existing"
			? [{ key: item.key, name: item.name, size: item.size, mimeType: item.mimeType }]
			: [],
	);
	const postFileKeys = post.files.map((file) => file.key);
	const filesDirty =
		keptFileMetas.length !== input.files.length ||
		keptFileMetas.length !== postFileKeys.length ||
		keptFileMetas.some((meta, index) => meta.key !== postFileKeys[index]);

	return {
		description: input.description || null,
		mentions: input.mentions,
		videos: uploaded.videos,
		...(uploaded.cfImageIds.length > 0 ? { cfImageIds: uploaded.cfImageIds } : {}),
		...(orderChanged ? { imageOrder } : {}),
		...(filesDirty ? { files: [...keptFileMetas, ...uploaded.fileMetas] } : {}),
		...(input.location !== undefined ? { location: input.location } : {}),
	};
}

/** Usunięte zdjęcia znikają osobnym DELETE; po nieudanej próbie zapisu mogą już nie istnieć. */
async function removePostImages(postId: string, imageIds: string[]): Promise<void> {
	await Promise.all(
		imageIds.map(async (imageId) => {
			try {
				await deletePostImage(postId, imageId);
			} catch (error) {
				if (error instanceof ApiError && error.status === 404) return;
				throw error;
			}
		}),
	);
}

/** Błąd PATCH-a w kształcie UploadFlowError — spójny z resztą pipeline'u (komunikat + krok + status). */
function patchError(error: unknown): unknown {
	if (!(error instanceof ApiError)) return error;
	return new UploadFlowError(
		"save-post-edit",
		"http",
		apiErrorMessage(error, {
			forbidden: "Brak uprawnień do edycji tego posta",
			fallback: "Nie udało się edytować posta",
		}),
		`HTTP ${error.status}`,
	);
}

/**
 * Zapis edycji JEDNYM PATCH-em: nowe zdjęcia, pliki i usunięte zdjęcia idą
 * równolegle, potem wideo (sekwencyjnie, z postępem), na końcu jedno żądanie
 * z całą treścią. Do tego PATCH-a w bazie zmienia się tylko usunięcie zdjęć
 * (osobne DELETE) — nieudany upload nie zostawia posta z połową edycji, jak
 * dawniej, gdy każda część leciała osobnym PATCH-em.
 */
export async function savePostEdit(
	post: PostData,
	input: SavePostEditInput,
	progress: SavePostEditProgress = {},
): Promise<void> {
	const keptImageIds = new Set(
		input.media.flatMap((item) => (item.existingId ? [item.existingId] : [])),
	);
	const removedImageIds = post.images.flatMap((image) =>
		keptImageIds.has(image.id) ? [] : [image.id],
	);
	const newImageFiles = input.media.flatMap((item) => (item.file ? [item.file] : []));

	const [cfImageIds, fileMetas] = await Promise.all([
		uploadImages(newImageFiles, {
			onProgress: progress.onImageProgress,
			onSlowLink: progress.onSlowLink,
		}),
		uploadPostFiles(newPostFiles(input.files)),
		removePostImages(post.id, removedImageIds),
	]);
	const videos = await uploadVideoPlan(input.videos, progress.onVideoProgress ?? (() => {}));

	try {
		await updatePost(post.id, planPostPatch(post, input, { cfImageIds, fileMetas, videos }));
	} catch (error) {
		throw patchError(error);
	}
}

export interface UseSavePostEditResult {
	save: (input: SavePostEditInput) => Promise<void>;
	isPending: boolean;
	uploadProgress: VideoPublishProgress | null;
	imageProgress: ImageUploadProgress | null;
	isSlowUpload: boolean;
	isError: boolean;
	error: Error | null;
}

/**
 * Hook właściciel zapisu edycji (odpowiednik `usePublishPost`): po udanym
 * PATCH-u odświeża post w cache i wraca do niego od razu — bez czekania na
 * pełny pasek. Nigdy nie odrzuca — błąd ląduje w `error`.
 */
export function useSavePostEdit(post: PostData): UseSavePostEditResult {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const {
		isPending,
		uploadProgress,
		imageProgress,
		isSlowUpload,
		isError,
		error,
		setUploadProgress,
		setImageProgress,
		setIsSlowUpload,
		start,
		fail,
	} = useComposerSubmitState();

	const save = useCallback(
		async (input: SavePostEditInput) => {
			start();
			try {
				await savePostEdit(post, input, {
					onImageProgress: setImageProgress,
					onSlowLink: () => setIsSlowUpload(true),
					onVideoProgress: setUploadProgress,
				});
				await queryClient.invalidateQueries({ queryKey: postKeys.all });
				await navigate({ to: "/app/post/$id", params: { id: post.id } });
			} catch (e) {
				fail(e);
			}
		},
		[
			navigate,
			post,
			queryClient,
			setUploadProgress,
			setIsSlowUpload,
			setImageProgress,
			start,
			fail,
		],
	);

	return { save, isPending, uploadProgress, imageProgress, isSlowUpload, isError, error };
}
