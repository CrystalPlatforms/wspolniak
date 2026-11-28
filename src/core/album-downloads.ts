// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Podstawa nazwy pliku z tytułu albumu: usuwa znaki niedozwolone w nazwach
 * plików (także `/` i `\` — separatory ścieżek) i kontrolne, zwija białe znaki,
 * ucina do 80 znaków. Pusty/znikający tytuł → „album".
 */
function albumDownloadFileBase(albumTitle: string): string {
	const cleaned = Array.from(albumTitle)
		.map((ch) => {
			const isForbidden = '/\\:*?"<>|'.includes(ch);
			const DEL = String.fromCharCode(127);
			const isControl = ch < " " || ch === DEL;
			if (isForbidden || isControl) return " ";
			return ch;
		})
		.join("")
		.replace(/\s+/g, " ")
		.trim()
		.slice(0, 80)
		.trim();
	return cleaned.length > 0 ? cleaned : "album";
}

/** Nazwa pliku ZIP ze zdjęciami albumu (#175) — sanityzowana z tytułu albumu. */
export function albumZipFilename(albumTitle: string): string {
	return `${albumDownloadFileBase(albumTitle)} - zdjęcia.zip`;
}
