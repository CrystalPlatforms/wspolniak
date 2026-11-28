// SPDX-License-Identifier: AGPL-3.0-or-later

import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { ApiError } from "@/api/client";
import { uploadPostFile } from "@/api/post-files";
import { postKeys, postsUrl } from "@/api/posts";
import type { Mention } from "@/components/app/mention-input";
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

/** Wideo oczekujące na upload przy publikacji (z kompozytora). */
interface PublishVideoInput {
	file: File;
	title: string;
}

/** Wejście publikacji posta (tekst + pliki + wideo + wzmianki + ankieta #241). */
export interface PublishPostInput {
	description: string | null;
	files: File[];
	pendingVideos: PublishVideoInput[];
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
 * Czas wypełniania paska postępu (ms). MUSI zgadzać się z animacją `7s` klasy
 * `animate-[publish-indeterminate_7s_ease-out_forwards]` w `composer-chrome.tsx`.
 * Pasek ma dojść do 100% zanim nawigujemy do feedu.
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
	 * transferu (< 100 KB/s po 2 s) — wołane per plik, NIE przerywa uploadu.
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
 * zachowana (jak plan wideo). Zwraca metadane do pola `files` create/PATCH.
 */
export async function uploadPostFilesForCreate(files: File[]): Promise<PostFileMeta[]> {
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
 * Element planu wideo — `existing` idzie 1:1 (round-trip), `pending` zostaje
 * wgryty przed zapisem. Kolejność planu = kolejność odtwarzania w poście (F3).
 */
export type VideoPlanEntry =
	| { kind: "existing"; entry: PostVideoEntry }
	| { kind: "pending"; file: File; title: string };

/**
 * Realizuje plan wideo: wgrywa wpisy `pending` SEKWENCYJNIE (postęp per wideo),
 * `existing` przepuszcza 1:1. Zwraca wpisy `videos` w kolejności planu.
 * 503 z upload-session = YouTube niepołączony → VideoNotConnectedError.
 */
export async function uploadVideoPlan(
	plan: VideoPlanEntry[],
	onProgress: (p: VideoPublishProgress) => void,
	uploadVideoFn?: typeof runVideoUpload,
): Promise<PostVideoEntry[]> {
	const upload = uploadVideoFn ?? runVideoUpload;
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
			const uploaded = await upload(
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
 * Wgrywa pending wideo SEKWENCYJNIE (kolejność = kolejność odtwarzania) i zwraca
 * wpisy `videos` do osadzenia w poście. 503 z upload-session = YouTube
 * niepołączony → VideoNotConnectedError.
 */
async function uploadPendingVideos(
	videos: PublishVideoInput[],
	onProgress: (p: VideoPublishProgress) => void,
	uploadVideoFn?: typeof runVideoUpload,
): Promise<PostVideoEntry[]> {
	return uploadVideoPlan(
		videos.map((v) => ({ kind: "pending" as const, file: v.file, title: v.title })),
		onProgress,
		uploadVideoFn,
	);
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
	const videoEntries = await uploadPendingVideos(
		options.input.pendingVideos,
		options.onUploadProgress ?? (() => {}),
		options.uploadVideoFn,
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
	const attachedFiles = await uploadPostFilesForCreate(input.postFiles ?? []);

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
		const body = (await res.json().catch(() => null)) as {
			error?: unknown;
			details?: { fieldErrors?: Record<string, string[]> };
		} | null;
		const fieldsText = Object.entries(body?.details?.fieldErrors ?? {})
			.map(([field, errors]) => `${field}: ${(errors ?? []).join(", ")}`)
			.join("; ");
		const detail = [`HTTP ${res.status}`, fieldsText].filter(Boolean).join(" — ");

		throw new UploadFlowError(
			"create-post",
			"http",
			typeof body?.error === "string" ? body.error : "Nie udało się utworzyć posta",
			detail,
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
	/**
	 * Upload zdjęcia trwa dłużej niż 7 s (issue #199) — UI pokazuje ostrzeżenie
	 * „wolne łącze". Resetuje się przy nowej publikacji i po jej zakończeniu.
	 */
	isSlowUpload: boolean;
	isError: boolean;
	error: Error | null;
	reset: () => void;
}

/**
 * Hook (deep module) właściciel publishowania. `isPending` zostaje true przez CAŁY flow
 * (upload wideo → create → refetch → odczekanie paska → navigate), więc pasek jest
 * widoczny aż do pełna i znika dopiero przy nawigacji. Przy błędzie `isPending=false`,
 * `error` ustawione.
 */
export function usePublishPost(): UsePublishPostResult {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const [isPending, setIsPending] = useState(false);
	const [uploadProgress, setUploadProgress] = useState<VideoPublishProgress | null>(null);
	const [imageProgress, setImageProgress] = useState<ImageUploadProgress | null>(null);
	const [isSlowUpload, setIsSlowUpload] = useState(false);
	const [error, setError] = useState<Error | null>(null);

	const publish = useCallback(
		async (input: PublishPostInput) => {
			setError(null);
			setUploadProgress(null);
			setImageProgress(null);
			setIsSlowUpload(false);
			setIsPending(true);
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
				setError(e instanceof Error ? e : new Error(String(e)));
				setUploadProgress(null);
				setImageProgress(null);
				setIsSlowUpload(false);
				setIsPending(false);
			}
		},
		[navigate, queryClient],
	);

	return {
		publish,
		isPending,
		uploadProgress,
		imageProgress,
		isSlowUpload,
		isError: error !== null,
		error,
		reset: () => {
			setError(null);
			setUploadProgress(null);
			setImageProgress(null);
			setIsSlowUpload(false);
			setIsPending(false);
		},
	};
}
