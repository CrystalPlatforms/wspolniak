// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Mention } from "@/components/app/shared/mention-input";
import {
	MAX_POST_FILE_BYTES,
	MAX_POST_FILE_MB,
	MAX_POST_FILES,
	type PostFileEntry,
} from "@/db/post-files/schema";
import {
	MAX_DESCRIPTION_LENGTH,
	MAX_POST_IMAGES,
	MAX_POST_VIDEOS,
	type PostVideoEntry,
} from "@/db/posts/schema";

/**
 * Twardy limit Cloudflare Images na jeden obraz (19 MB) — flaga „za duże" (issue
 * #200) i cel zmniejszenia w dialogu. To limit ZDJĘĆ; limit załączników (R2)
 * przychodzi z serwera jako MAX_POST_FILE_MB.
 */
export const MAX_IMAGE_BYTES = MAX_POST_FILE_MB * 1024 * 1024;
/** Limit zdjęć kompozytora (jedno źródło prawdy dla walidacji i tytułu przycisku). */
const MAX_IMAGES = MAX_POST_IMAGES;

/** Kafelek zdjęcia na siatce: nowy plik z podglądem albo zdjęcie już istniejące w poście. */
export interface MediaItem {
	id: string;
	file?: File;
	/**
	 * Podgląd: URL.createObjectURL dla nowego pliku (zwalnia usuwanie/podmiana)
	 * albo URL miniatury z Cloudflare Images dla zdjęcia, które już jest w poście.
	 */
	preview?: string;
	isOversized?: boolean;
	/** Id wiersza zdjęcia w bazie — tylko zdjęcia istniejące w poście (edycja, #251). */
	existingId?: string;
}

/** Plik → kafelek zdjęcia (podgląd + flaga „za duże"). */
export function toMediaItem(file: File): MediaItem {
	return {
		id: crypto.randomUUID(),
		file,
		preview: URL.createObjectURL(file),
		isOversized: file.size > MAX_IMAGE_BYTES,
	};
}

/** Podmiana pliku po zmniejszeniu (issue #200): nowy podgląd, flaga zdjęta. */
export function replaceMediaFile(media: MediaItem[], id: string, nextFile: File): MediaItem[] {
	return media.map((item) => {
		if (item.id !== id) return item;
		if (item.preview) URL.revokeObjectURL(item.preview);
		return {
			...item,
			file: nextFile,
			preview: URL.createObjectURL(nextFile),
			isOversized: nextFile.size > MAX_IMAGE_BYTES,
		};
	});
}

/** Nowe wideo z kompozytora — czeka na upload do YouTube przy publikacji/zapisie. */
export interface PendingVideo {
	kind: "pending";
	key: string;
	file: File;
	title: string;
	preview: string;
}

/** Wideo już osadzone w poście (edycja) — do zapisu przechodzi 1:1. */
export interface ExistingVideo {
	kind: "existing";
	key: string;
	entry: PostVideoEntry;
}

/** Wideo kompozytora w kolejności odtwarzania: istniejące i nowe obok siebie. */
export type ComposerVideo = ExistingVideo | PendingVideo;

function titleFromFileName(fileName: string): string {
	return fileName.replace(/\.[^.]+$/, "").trim();
}

export function toPendingVideo(file: File): PendingVideo {
	return {
		kind: "pending",
		key: `vid-${crypto.randomUUID()}`,
		file,
		title: titleFromFileName(file.name),
		preview: URL.createObjectURL(file),
	};
}

export function toExistingVideo(entry: PostVideoEntry): ExistingVideo {
	return { kind: "existing", key: entry.youtubeVideoId, entry };
}

export function isPendingVideo(video: ComposerVideo): video is PendingVideo {
	return video.kind === "pending";
}

/** Plik załączony do posta: istniejący w R2 albo nowy, do wysłania przy zapisie. */
export type PostFileItem = (PostFileEntry & { kind: "existing" }) | NewPostFile;

export interface NewPostFile {
	kind: "new";
	id: string;
	file: File;
}

export function toExistingPostFile(entry: PostFileEntry): PostFileItem {
	return { kind: "existing", ...entry };
}

export function toNewPostFile(file: File): NewPostFile {
	return { kind: "new", id: crypto.randomUUID(), file };
}

/** Same nowe pliki (do uploadu) — istniejące pomijane. */
export function newPostFiles(files: PostFileItem[]): File[] {
	return files.flatMap((item) => (item.kind === "new" ? [item.file] : []));
}

/** Wspomnienia, których `@imię` nadal stoi w tekście (po edycji opisu). */
export function mentionsInText(mentions: Mention[], description: string): Mention[] {
	return mentions.filter((mention) => description.includes(`@${mention.name}`));
}

/** Wynik podziału wyboru z wybierarki na kafelki (reviza usera). */
export interface AttachmentSplit {
	images: MediaItem[];
	videos: PendingVideo[];
	files: NewPostFile[];
	errors: string[];
}

/** Aktualne zapełnienie kafelków — limity liczone per typ. */
export interface AttachmentCounts {
	images: number;
	videos: number;
	files: number;
}

/**
 * Wybór z wybierarki „Dodaj załączniki” dzieli się po MIME na zdjęcia, wideo
 * (tytuł z nazwy pliku) i pliki. Limity liczby i rozmiaru liczone są per typ,
 * razem z tym, co już jest w poście — tworzenie i edycja dzielą tę samą regułę
 * (#251), a pliki z mostka Androida przechodzą przez nią jak ręczny wybór.
 */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: liniowy klasyfikator MIME z limitami — split na helpery zaciemniłby kod
export function splitAttachmentFiles(incoming: File[], counts: AttachmentCounts): AttachmentSplit {
	const split: AttachmentSplit = { images: [], videos: [], files: [], errors: [] };
	for (const file of incoming) {
		const mime = file.type || "application/octet-stream";
		if (mime.startsWith("image/")) {
			if (counts.images + split.images.length >= MAX_IMAGES) {
				// #250: prosty komunikat limitu — bez nazwy pliku, bez powtórzeń.
				split.errors.push(`Maksymalnie ${MAX_IMAGES} mediów`);
				continue;
			}
			split.images.push(toMediaItem(file));
		} else if (mime.startsWith("video/")) {
			if (counts.videos + split.videos.length >= MAX_POST_VIDEOS) {
				split.errors.push(`${file.name}: limit ${MAX_POST_VIDEOS} wideo`);
				continue;
			}
			split.videos.push(toPendingVideo(file));
		} else {
			if (counts.files + split.files.length >= MAX_POST_FILES) {
				split.errors.push(`${file.name}: limit ${MAX_POST_FILES} plików`);
				continue;
			}
			if (file.size > MAX_POST_FILE_BYTES) {
				split.errors.push(`${file.name}: przekracza limit ${MAX_POST_FILE_MB} MB`);
				continue;
			}
			split.files.push(toNewPostFile(file));
		}
	}
	return split;
}

/** Komunikat dla posta bez treści — ten sam przy tworzeniu i edycji (#251). */
export const EMPTY_POST_MESSAGE = "Dodaj tekst, załączniki, ankietę albo położenie";

/** Co liczy się jako treść posta — do aktywności przycisku i sprawdzenia przy wysyłce. */
export interface ComposerContent {
	description: string;
	images: number;
	videos: number;
	files: number;
	hasPoll: boolean;
	hasLocation: boolean;
}

/** Czy post ma jakąkolwiek treść (tekst, cokolwiek z załączników, ankietę albo położenie). */
export function hasComposerContent(content: ComposerContent): boolean {
	return (
		content.images > 0 ||
		content.videos > 0 ||
		content.files > 0 ||
		content.description.trim().length > 0 ||
		content.hasPoll ||
		content.hasLocation
	);
}

/** Komunikat o za dużym zdjęciu (issue #200) — klik podglądu otwiera dialog zmniejszania. */
export function oversizedImageMessage(fileName: string): string {
	return `Zdjęcie "${fileName}" jest za duże. Kliknij jego podgląd i zmniejsz je, albo usuń je przed publikacją.`;
}

/** Komunikat o za długim opisie (limit znaków z serwerowego schematu posta). */
export function descriptionTooLongMessage(length: number): string {
	return `Tekst posta jest za długi. Limit to ${MAX_DESCRIPTION_LENGTH} znaków, wpisanych: ${length}`;
}

/** Problem blokujący wysyłkę; `oversizedId` = kafelek, którego dialog otworzyć od razu. */
export interface ComposerSubmitProblem {
	message: string;
	oversizedId: string | null;
}

export interface ComposerSubmitCheck {
	description: string;
	media: MediaItem[];
	/** Błąd szkicu ankiety/lokalizacji z ich reguł (null = poprawny). */
	draftError: string | null;
	hasContent: boolean;
}

/**
 * Ostatnia linia obrony przed wysyłką, wspólna dla obu formularzy: za duże
 * zdjęcie → za długi opis → błąd szkicu → pusty post. Pierwsze dwa przypadki
 * oznaczają niepusty post, więc kolejność względem „pusty" nie zmienia wyniku.
 */
export function composerSubmitProblem(check: ComposerSubmitCheck): ComposerSubmitProblem | null {
	const oversized = check.media.find((item) => item.isOversized && item.file);
	if (oversized?.file) {
		return { message: oversizedImageMessage(oversized.file.name), oversizedId: oversized.id };
	}
	if (check.description.length > MAX_DESCRIPTION_LENGTH) {
		return { message: descriptionTooLongMessage(check.description.length), oversizedId: null };
	}
	if (check.draftError) return { message: check.draftError, oversizedId: null };
	if (!check.hasContent) return { message: EMPTY_POST_MESSAGE, oversizedId: null };
	return null;
}
