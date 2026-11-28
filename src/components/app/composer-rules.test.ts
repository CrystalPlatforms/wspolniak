// SPDX-License-Identifier: AGPL-3.0-or-later
// Czyste reguły kompozytora współdzielone przez tworzenie i edycję posta.
import { MAX_DESCRIPTION_LENGTH } from "@/db/posts/schema";
import {
	composerSubmitProblem,
	mentionsInText,
	newPostFiles,
	replaceMediaFile,
	toExistingPostFile,
	toMediaItem,
	toNewPostFile,
	toPendingVideo,
} from "./composer-rules";

function image(name = "foto.jpg", bytes = 10): File {
	return new File([new Uint8Array(bytes)], name, { type: "image/jpeg" });
}

describe("toMediaItem / replaceMediaFile", () => {
	it("kafelek dostaje stabilne, unikalne id i flagę „za duże” powyżej 19 MB", () => {
		const small = toMediaItem(image("a.jpg"));
		const big = toMediaItem(image("b.jpg", 20 * 1024 * 1024));

		expect(small.id).toMatch(/^[0-9a-f-]{36}$/);
		expect(small.isOversized).toBe(false);
		expect(big.isOversized).toBe(true);
		// dwa pliki w tej samej milisekundzie nie mogą dzielić id (dawniej img-${Date.now()}-${index})
		expect(toMediaItem(image("c.jpg")).id).not.toBe(small.id);
	});

	it("podmiana po zmniejszeniu dotyka tylko wskazanego kafelka i zdejmuje flagę", () => {
		const first = toMediaItem(image("duze.jpg", 20 * 1024 * 1024));
		const second = toMediaItem(image("inny.jpg"));
		const shrunk = image("duze.webp", 100);

		const next = replaceMediaFile([first, second], first.id, shrunk);

		expect(next[0]).toMatchObject({ id: first.id, file: shrunk, isOversized: false });
		expect(next[0]?.preview).not.toBe(first.preview);
		expect(next[1]).toBe(second);
	});
});

describe("wideo i pliki — jeden kształt", () => {
	it("nowe wideo: tytuł z nazwy pliku bez rozszerzenia, klucz unikalny", () => {
		const video = toPendingVideo(new File(["v"], "kotek-nad-morzem.MP4", { type: "video/mp4" }));

		expect(video).toMatchObject({ kind: "pending", title: "kotek-nad-morzem" });
		expect(video.key).not.toBe(toPendingVideo(new File(["v"], "x.mp4")).key);
	});

	it("istniejący plik posta staje się elementem listy z kind=existing i zachowuje metadane", () => {
		const item = toExistingPostFile({
			id: "f1",
			key: "k1",
			name: "a.pdf",
			size: 1,
			mimeType: "application/pdf",
		});

		expect(item).toEqual({
			kind: "existing",
			id: "f1",
			key: "k1",
			name: "a.pdf",
			size: 1,
			mimeType: "application/pdf",
		});
	});

	it("newPostFiles zwraca same nowe pliki do uploadu", () => {
		const pdf = new File(["%PDF"], "a.pdf");
		const items = [
			toExistingPostFile({
				id: "f1",
				key: "k1",
				name: "old.pdf",
				size: 1,
				mimeType: "application/pdf",
			}),
			toNewPostFile(pdf),
		];

		expect(newPostFiles(items)).toEqual([pdf]);
	});
});

describe("mentionsInText", () => {
	it("zostawia tylko wspomnienia, których @imię nadal stoi w tekście", () => {
		const mentions = [
			{ userId: "u1", name: "Ania" },
			{ userId: "u2", name: "Basia" },
		];

		expect(mentionsInText(mentions, "Cześć @Ania!")).toEqual([{ userId: "u1", name: "Ania" }]);
	});
});

describe("composerSubmitProblem — kolejność sprawdzanych problemów", () => {
	const fine = {
		description: "ok",
		media: [toMediaItem(image())],
		draftError: null,
		hasContent: true,
	};

	it("brak problemu", () => {
		expect(composerSubmitProblem(fine)).toBeNull();
	});

	it("za duże zdjęcie wygrywa i wskazuje kafelek do otwarcia", () => {
		const big = toMediaItem(image("duze.jpg", 20 * 1024 * 1024));

		expect(
			composerSubmitProblem({
				...fine,
				description: "x".repeat(MAX_DESCRIPTION_LENGTH + 1),
				media: [big],
			}),
		).toEqual({
			message: expect.stringContaining('"duze.jpg" jest za duże'),
			oversizedId: big.id,
		});
	});

	it("za długi opis przed błędem szkicu i przed pustym postem", () => {
		const long = "x".repeat(MAX_DESCRIPTION_LENGTH + 1);

		expect(
			composerSubmitProblem({
				...fine,
				description: long,
				draftError: "zły szkic",
				hasContent: false,
			}),
		).toEqual({
			message: expect.stringContaining("za długi"),
			oversizedId: null,
		});
	});

	it("błąd szkicu ankiety/lokalizacji przed pustym postem", () => {
		expect(
			composerSubmitProblem({ ...fine, draftError: "Podaj nazwę miejsca", hasContent: false }),
		).toEqual({
			message: "Podaj nazwę miejsca",
			oversizedId: null,
		});
	});

	it("pusty post", () => {
		expect(composerSubmitProblem({ ...fine, media: [], hasContent: false })).toEqual({
			message: "Dodaj tekst, załączniki, ankietę albo położenie",
			oversizedId: null,
		});
	});
});
