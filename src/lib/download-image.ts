// SPDX-License-Identifier: AGPL-3.0-or-later
import { findAndroidBridge } from "./android-bridge";

const IMAGE_MIME = "image/jpeg";

function isMobileDevice(): boolean {
	return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

/** Czy strona działa w powłoce Androida (mostek z F3, #222). */
export function isAndroidWrapper(): boolean {
	return findAndroidBridge() !== null;
}

/**
 * Zapis w powłoce (#225, iteracja 4): bajty przekazane mostkiem do zapisu
 * (MediaStore Downloads po stronie shellu). ZERO nawigacji — dokument zostaje,
 * więc lightbox nie znika. Nawigacja na trasę attachment okazała się złym
 * pomysłem: pełne przeładowanie dokumentu zabija stan SPA.
 * @returns true, gdy powłoka potwierdziła zapis.
 */
async function saveBlobViaBridge(blob: Blob, filename: string): Promise<boolean> {
	const bridge = findAndroidBridge();
	if (!bridge?.saveFile) return false;
	let base64: string;
	try {
		base64 = await blobToBase64(blob);
	} catch {
		return false;
	}
	const ok = bridge.saveFile(filename, blob.type || "application/octet-stream", base64);
	if (ok) alert("Zapisano do galerii, jeśli nie ma — powinno być w Pobranych");
	return ok;
}

function blobToBase64(blob: Blob): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => {
			const result = String(reader.result ?? "");
			const comma = result.indexOf(",");
			resolve(comma >= 0 ? result.slice(comma + 1) : result);
		};
		reader.onerror = () => reject(new Error("FileReader nie przeczytał bloba"));
		reader.readAsDataURL(blob);
	});
}

/**
 * Zapis bajtów po stronie klienta — wspólna droga zdjęć i załączników: w powłoce
 * Androida mostkiem (MediaStore), w przeglądarce kotwicą a[download].
 */
export async function saveBlob(blob: Blob, filename: string): Promise<void> {
	if (await saveBlobViaBridge(blob, filename)) return;
	const blobUrl = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = blobUrl;
	link.download = filename;
	link.style.display = "none";
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
	URL.revokeObjectURL(blobUrl);
}

/**
 * Pobiera zdjęcie i zapisuje je (`saveBlob`); na telefonie najpierw proponuje
 * systemowy arkusz udostępniania z plikiem (#37). Gdy fetch nie wychodzi —
 * otwiera URL w nowej karcie.
 */
export async function downloadImage(
	url: string,
	filename: string,
	onProgress?: (loaded: number, total: number) => void,
): Promise<void> {
	try {
		const response = await fetch(url);
		if (!response.ok) {
			window.open(url, "_blank");
			return;
		}
		const blob = await readBlob(response, onProgress);
		if (await tryShareOnMobile(blob, filename)) return;
		await saveBlob(blob, filename);
	} catch {
		window.open(url, "_blank");
	}
}

/** Bajty odpowiedzi; z content-length czytane strumieniowo, z raportowaniem postępu. */
async function readBlob(
	response: Response,
	onProgress?: (loaded: number, total: number) => void,
): Promise<Blob> {
	const total = Number(response.headers.get("content-length") || 0);
	if (!response.body || total <= 0) return response.blob();

	const reader = response.body.getReader();
	const chunks: Uint8Array[] = [];
	let loaded = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		chunks.push(value);
		loaded += value.length;
		onProgress?.(loaded, total);
	}
	return new Blob(chunks as BlobPart[], {
		type: response.headers.get("content-type") || IMAGE_MIME,
	});
}

/** Mobilne przeglądarki: systemowy arkusz udostępniania z plikiem (#37). */
async function tryShareOnMobile(blob: Blob, filename: string): Promise<boolean> {
	if (!isMobileDevice()) return false;
	const file = new File([blob], filename, { type: blob.type || IMAGE_MIME });
	if (!navigator.share || !navigator.canShare?.({ files: [file] })) return false;
	try {
		await navigator.share({ files: [file] });
		return true;
	} catch {
		return false; // user zamknął arkusz — spadamy do zwykłego zapisu
	}
}
