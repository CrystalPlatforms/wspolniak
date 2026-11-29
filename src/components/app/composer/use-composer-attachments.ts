// SPDX-License-Identifier: AGPL-3.0-or-later
import { useCallback, useReducer } from "react";
import {
	type ComposerVideo,
	type MediaItem,
	type PostFileItem,
	replaceMediaFile,
	splitAttachmentFiles,
} from "@/components/app/composer/composer-rules";

/** Stan załączników kompozytora — tworzenie zaczyna od pustego, edycja od rzeczy już w poście. */
export interface ComposerItems {
	media: MediaItem[];
	videos: ComposerVideo[];
	files: PostFileItem[];
}

interface AttachmentsState extends ComposerItems {
	/** Komunikat nad formularzem: odrzucenia z wybierarki albo błąd walidacji wysyłki. */
	error: string | null;
	/** Kafelek otwarty w dialogu „za duże zdjęcie" (issue #200). */
	oversizedId: string | null;
}

type AttachmentsAction =
	| { type: "pick"; incoming: File[] }
	| { type: "setError"; error: string | null }
	| { type: "setMedia"; media: MediaItem[] }
	| { type: "replaceFile"; id: string; file: File }
	| { type: "removeFile"; id: string }
	| { type: "removeVideo"; key: string }
	| { type: "reorderVideos"; keys: string[] }
	| { type: "openOversized"; id: string }
	| { type: "closeOversized" };

function reducer(state: AttachmentsState, action: AttachmentsAction): AttachmentsState {
	switch (action.type) {
		case "pick": {
			const split = splitAttachmentFiles(action.incoming, {
				images: state.media.length,
				videos: state.videos.length,
				files: state.files.length,
			});
			return {
				media: [...state.media, ...split.images],
				videos: [...state.videos, ...split.videos],
				files: [...state.files, ...split.files],
				// #250: ten sam komunikat (np. limit mediów) ma się pokazać raz, nie per odrzucony plik.
				error: split.errors.length > 0 ? [...new Set(split.errors)].join(", ") : null,
				oversizedId: state.oversizedId,
			};
		}
		case "setError":
			return { ...state, error: action.error };
		case "setMedia":
			return { ...state, media: action.media };
		case "replaceFile":
			return { ...state, media: replaceMediaFile(state.media, action.id, action.file) };
		case "removeFile":
			return { ...state, files: state.files.filter((file) => file.id !== action.id) };
		case "removeVideo":
			return { ...state, videos: state.videos.filter((video) => video.key !== action.key) };
		case "reorderVideos":
			return {
				...state,
				videos: action.keys.flatMap((key) => {
					const video = state.videos.find((item) => item.key === key);
					return video ? [video] : [];
				}),
			};
		case "openOversized":
			return { ...state, oversizedId: action.id };
		case "closeOversized":
			return { ...state, oversizedId: null };
	}
}

const EMPTY_ITEMS: ComposerItems = { media: [], videos: [], files: [] };

export interface ComposerAttachments extends ComposerItems {
	error: string | null;
	oversizedId: string | null;
	/** Wybór z wybierarki (albo inny zestaw plików) — podział i limity robi `splitAttachmentFiles`. */
	pickAttachments: (incoming: File[]) => void;
	setError: (error: string | null) => void;
	setMedia: (next: MediaItem[]) => void;
	/** Podmiana pliku zdjęcia po zmniejszeniu (issue #200). */
	replaceMediaFile: (id: string, nextFile: File) => void;
	removeFile: (file: PostFileItem) => void;
	/** Usuwa wideo z listy i zwalnia podgląd nowego pliku. */
	removeVideo: (video: ComposerVideo) => void;
	reorderVideos: (keys: string[]) => void;
	openOversized: (id: string) => void;
	closeOversized: () => void;
}

/**
 * Załączniki kompozytora (zdjęcia, wideo, pliki) — jeden stan dla tworzenia
 * i edycji. Reduktor dostaje aktualne zapełnienie nawet ze starego closure
 * (odbiór plików mostka Androida po await), więc limity liczą zawsze to,
 * co faktycznie stoi na siatce.
 */
export function useComposerAttachments(initial: ComposerItems = EMPTY_ITEMS): ComposerAttachments {
	const [state, dispatch] = useReducer(reducer, { ...initial, error: null, oversizedId: null });

	const removeVideo = useCallback((video: ComposerVideo) => {
		if (video.kind === "pending") URL.revokeObjectURL(video.preview);
		dispatch({ type: "removeVideo", key: video.key });
	}, []);

	return {
		media: state.media,
		videos: state.videos,
		files: state.files,
		error: state.error,
		oversizedId: state.oversizedId,
		pickAttachments: useCallback((incoming: File[]) => dispatch({ type: "pick", incoming }), []),
		setError: useCallback((error: string | null) => dispatch({ type: "setError", error }), []),
		setMedia: useCallback((media: MediaItem[]) => dispatch({ type: "setMedia", media }), []),
		replaceMediaFile: useCallback(
			(id: string, file: File) => dispatch({ type: "replaceFile", id, file }),
			[],
		),
		removeFile: useCallback(
			(file: PostFileItem) => dispatch({ type: "removeFile", id: file.id }),
			[],
		),
		removeVideo,
		reorderVideos: useCallback((keys: string[]) => dispatch({ type: "reorderVideos", keys }), []),
		openOversized: useCallback((id: string) => dispatch({ type: "openOversized", id }), []),
		closeOversized: useCallback(() => dispatch({ type: "closeOversized" }), []),
	};
}
