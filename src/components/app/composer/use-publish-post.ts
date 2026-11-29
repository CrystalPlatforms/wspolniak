// SPDX-License-Identifier: AGPL-3.0-or-later

import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { ApiError, apiErrorFromResponse } from "@/api/client";
import { uploadPostFile } from "@/api/post-files";
import { postKeys, postsUrl } from "@/api/posts";
import type { ComposerVideo, PendingVideo } from "@/components/app/composer/composer-rules";
import { useComposerSubmitState } from "@/components/app/composer/use-composer-submit-state";
import type { Mention } from "@/components/app/shared/mention-input";
import { runVideoUpload, VideoUploadHttpError } from "@/components/video/use-video-upload";
import type { PostFileMeta } from "@/db/post-files/schema";
import {
	type CreatePostRequest,
	MAX_DESCRIPTION_LENGTH,
	type PostVideoEntry,
} from "@/db/posts/schema";
import {
	type ImageUploadProgress,
	UploadFlowError,
	uploadFetch,
	uploadImages,
} from "@/images/upload";

/** Wejście publikacji posta (tekst + pliki + wideo + wzmianki + ankieta #241). */
export interface PublishPostInput {
	description: string | null;
	files: File[];
	/** Wideo z kompozytora czekające na upload do YouTube. */
	pendingVideos: PendingVideo[];
	mentions: Mention[];
	/** Ankieta walidowana schematem wysyłki; null/undefined = bez ankiety. */
	poll?: { question: string; options: string[] } | null;
	/** Lokalizacja (#242); null/undefined = bez lokalizacji. */
	location?: { lat: number; lng: number; label?: string } | null;
	/** Pliki (#243) — wgrane do R2 dopiero tutaj, przy publikacji. */
	postFiles?: File[];
}

/** Postęp wgrywania wideo przy publikacji — label „Wideo 1/2 — 45%". */
export interface VideoPublishProgress {
	videoIndex: number;
	total: number;
	percent: number;
}

/**
 * Czas wypełniania paska postępu (ms). Jedyne źródło tej wartości: animacja
 * paska w `composer-chrome.tsx` i toast o wideo w `use-video-published-toast.ts`
 * czytają ją stąd. Pasek ma dojść do 100% zanim nawigujemy do feedu.
 */
export const PUBLISH_BAR_DURATION_MS = 7000;

export interface RunPublishFlowOptions {
	input: PublishPostInput;
	navigate: (opts: { to: string; search?: Record<string, unknown> }) => Promise<void> | void;
	queryClient: QueryClient;
	/** Moment startu (Date.now(), ms) — do obliczenia ile brakuje do pełnego paska. */
	startedAt: number;
	/** Postęp uploadu wideo („Wideo 1/2 — 45%") — do labelu przycisku. */
	onUploadProgress?: (p: VideoPublishProgress) => void;
	/**
	 * Ostrzeżenie „wolne łącze" (issue #203): mierzone z realnej przepustowości
	 * transferu, wołane per plik, NIE przerywa uploadu.
	 */
	onSlowUpload?: (fileName: string) => void;
	/** Postęp uploadu zdjęć z realnych bajtów („Zdjęcie i/N — x") — issue #203. */
	onImageProgress?: (p: ImageUploadProgress) => void;
	/** Jedyna granica sieci — mockowana w testach, realna w hooku usePublishPost. */
	createPostFn?: (input: PublishPostInput & { videos: PostVideoEntry[] }) => Promise<unknown>;
	/** Granica uploadu wideo (session → chunks → confirm) — mockowana w testach. */
	uploadVideoFn?: typeof runVideoUpload;
}

/**
 * Upload plików posta (#243): po jednym multipart POST na plik do R2, kolejność
 * zachowana. Zwraca metadane do pola `files` create/PATCH.
 */
export async function uploadPostFiles(files: File[]): Promise<PostFileMeta[]> {
	const metas: PostFileMeta[] = [];
	for (const file of files) {
		try {
			metas.push(await uploadPostFile(file));
		} catch (error) {
			if (error instanceof ApiError) {
				throw new UploadFlowError(
					"create-post",
					"http",
					"Nie udało się wysłać plików",
					[`HTTP ${error.status}`, error.message].join(" — "),
				);
			}
			throw error;
		}
	}
	return metas;
}

/**
 * YouTube niepołączony (upload-session → 503): UI zamienia picker na instrukcję
 * admina zamiast ogólnego błędu publikacji (us story 7, #194).
 */
export class VideoNotConnectedError extends Error {
	constructor() {
		super("Podłącz YouTube w panelu admina");
		this.name = "VideoNotConnectedError";
	}
}

/**
 * Realizuje listę wideo kompozytora: wpisy `existing` przechodzą 1:1, `pending`
 * wgrywa SEKWENCYJNIE (postęp per wideo). Zwraca wpisy `videos` w kolejności
 * listy. 503 z upload-session = YouTube niepołączony → VideoNotConnectedError.
 */
export async function uploadVideoPlan(
	plan: ComposerVideo[],
	onProgress: (p: VideoPublishProgress) => void,
	uploadVideoFn: typeof runVideoUpload = runVideoUpload,
): Promise<PostVideoEntry[]> {
	const entries: PostVideoEntry[] = [];
	for (const [index, item] of plan.entries()) {
		if (item.kind === "existing") {
			entries.push(item.entry);
			continue;
		}
		// Progress 0% od razu na start wideo — UI pokazuje „Wgrywanie wideo i/N"
		// zanim pierwszy chunk (do 16 MiB) dotrze przez proxy do YouTube.
		onProgress({ videoIndex: index, total: plan.length, percent: 0 });
		try {
			const uploaded = await uploadVideoFn(
				{ file: item.file, title: item.title, description: null },
				(p) => {
					const percent =
						p.totalBytes === 0 ? 0 : Math.round((p.uploadedBytes / p.totalBytes) * 100);
					onProgress({ videoIndex: index, total: plan.length, percent });
				},
			);
			entries.push({
				youtubeVideoId: uploaded.youtubeVideoId,
				title: item.title,
				thumbnailUrl: uploaded.thumbnailUrl,
			});
		} catch (e) {
			if (e instanceof VideoUploadHttpError && e.status === 503) {
				throw new VideoNotConnectedError();
			}
			throw e;
		}
	}
	return entries;
}

/**
 * Pełny lifecycle publikacji (deep module, testowalny bez Reacta):
 * 1. `createPost` (upload zdjęć + create) — jedyna granica sieci.
 * 2. `refetchQueries` feedu — post musi być w cache, żeby po nawigacji był widoczny od razu.
 * 3. odczekanie do pełnego wypełnienia paska (`PUBLISH_BAR_DURATION_MS` od `startedAt`).
 * 4. `navigate` do `/app`.
 *
 * Błąd na którymokolwiek kroku → rzucany (formularz zostaje z tekstem/zdjęciami, error → Alert).
 */
export async function runPublishFlow(options: RunPublishFlowOptions): Promise<void> {
	const create =
		options.createPostFn ??
		((input: PublishPostInput & { videos: PostVideoEntry[] }) =>
			createPost(input, {
				onSlowLink: options.onSlowUpload,
				onImageProgress: options.onImageProgress,
			}));
	const videoEntries = await uploadVideoPlan(
		options.input.pendingVideos,
		options.onUploadProgress ?? (() => {}),
		options.uploadVideoFn ?? runVideoUpload,
	);
	await create({
		...options.input,
		videos: videoEntries,
	});
	await options.queryClient.refetchQueries({ queryKey: postKeys.feed() });
	const remaining = PUBLISH_BAR_DURATION_MS - (Date.now() - options.startedAt);
	if (remaining > 0) {
		await new Promise((resolve) => setTimeout(resolve, remaining));
	}
	await options.navigate({
		to: "/app",
		...(options.input.pendingVideos.length > 0 ? { search: { videoPublished: true } } : {}),
	});
}

/** Callbacki createPost → uploadImages (issue #203): wolne łącze + progres zdjęć. */
export interface CreatePostCallbacks {
	/** Ostrzeżenie „wolne łącze" z realnej przepustowości (issue #203). */
	onSlowLink?: (fileName: string) => void;
	/** Progres % per plik z realnych bajtów — „Zdjęcie i/N — x%" (issue #203). */
	onImageProgress?: (p: ImageUploadProgress) => void;
}

/** Szczegóły walidacji z ciała błędu (`details.fieldErrors` ze `ZodError.flatten()` serwera) jako jeden tekst. */
function fieldErrorsText(details: unknown): string {
	const fieldErrors = (details as { fieldErrors?: Record<string, string[]> } | null | undefined)
		?.fieldErrors;
	return Object.entries(fieldErrors ?? {})
		.map(([field, errors]) => `${field}: ${(errors ?? []).join(", ")}`)
		.join("; ");
}

/**
 * Realna funkcja create (granica sieci): kompresja + upload zdjęć i create postu.
 * Zdjęcia przez uploadImages (issue #135, #203: XHR bez twardego limitu,
 * progres % z realnych bajtów, wolne łącze z przepustowości, concurrency 2).
 * Odrzucenia serwera (limit dzienny, walidacja) przechodzą z własnym komunikatem serwera.
 */
export async function createPost(
	input: PublishPostInput & { videos?: PostVideoEntry[] },
	callbacks?: CreatePostCallbacks,
): Promise<void> {
	// Limit opisu to reguła serwera (schema create) — sprawdzany przed uploadem, by nie
	// wgrać zdjęć i plików posta, który i tak wróci z 400.
	const description = input.description ?? "";
	if (description.length > MAX_DESCRIPTION_LENGTH) {
		throw new UploadFlowError(
			"create-post",
			"http",
			`Tekst posta jest za długi — limit to ${MAX_DESCRIPTION_LENGTH} znaków (wpisanych: ${description.length})`,
		);
	}

	const cfImageIds =
		input.files.length > 0
			? await uploadImages(input.files, {
					onSlowLink: callbacks?.onSlowLink,
					onProgress: callbacks?.onImageProgress,
				})
			: [];

	// Pliki (#243): upload do R2 przed create; metadane lecą w polu `files`.
	const attachedFiles = await uploadPostFiles(input.postFiles ?? []);

	const payload: CreatePostRequest = {
		description: input.description || null,
		cfImageIds,
		videos: input.videos ?? [],
		mentions: input.mentions,
		poll: input.poll ?? null,
		location: input.location ?? null,
		files: attachedFiles.length > 0 ? attachedFiles : undefined,
	};

	// Krok create-post idzie przez uploadFetch (jak reszta pipeline'u): twardy timeout
	// i tłumaczenie awarii sieci na polski komunikat zamiast „Load failed".
	const res = await uploadFetch(
		postsUrl,
		{
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(payload),
		},
		"create-post",
	);

	if (!res.ok) {
		const apiError = await apiErrorFromResponse(res);
		// Główny komunikat zostaje po polsku (jak dotąd); przyczyna serwera idzie do detali.
		// Wyjątek: komunikaty serwera, które same są po polsku i konkretne (limit dzienny).
		const serverMessage = apiError.message.startsWith("Validation failed")
			? undefined
			: apiError.message;
		throw new UploadFlowError(
			"create-post",
			"http",
			serverMessage ?? "Nie udało się utworzyć posta",
			[`HTTP ${apiError.status}`, apiError.message, fieldErrorsText(apiError.details)]
				.filter(Boolean)
				.join(" — "),
		);
	}
}

export interface UsePublishPostResult {
	publish: (input: PublishPostInput) => Promise<void>;
	isPending: boolean;
	/** Postęp uploadu wideo („Wideo 1/2 — 45%") — null gdy poza fazą uploadu. */
	uploadProgress: VideoPublishProgress | null;
	/** Postęp uploadu zdjęć z realnych bajtów („Zdjęcie i/N — x") — issue #203. */
	imageProgress: ImageUploadProgress | null;
	/** Zmierzona przepustowość zdjęcia spadła poniżej progu wolnego łącza (issue #203) — UI pokazuje ostrzeżenie. */
	isSlowUpload: boolean;
	isError: boolean;
	error: Error | null;
}

/**
 * Hook (deep module) właściciel publishowania. `isPending` zostaje true przez CAŁY flow
 * (upload wideo → create → refetch → odczekanie paska → navigate), więc pasek jest
 * widoczny aż do pełna i znika dopiero przy nawigacji. Przy błędzie `isPending=false`,
 * `error` ustawione. Nigdy nie odrzuca — błąd ląduje w `error`.
 */
export function usePublishPost(): UsePublishPostResult {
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

	const publish = useCallback(
		async (input: PublishPostInput) => {
			start();
			try {
				await runPublishFlow({
					input,
					navigate,
					queryClient,
					startedAt: Date.now(),
					onUploadProgress: setUploadProgress,
					onSlowUpload: () => setIsSlowUpload(true),
					onImageProgress: setImageProgress,
				});
				// sukces: navigate odpaliło się w runPublishFlow, komponent się odmontuje.
				// Celowo nie zerujemy isPending — pasek ma być pełny aż do samej nawigacji.
			} catch (e) {
				fail(e);
			}
		},
		[navigate, queryClient, setUploadProgress, setIsSlowUpload, setImageProgress, start, fail],
	);

	return { publish, isPending, uploadProgress, imageProgress, isSlowUpload, isError, error };
}
