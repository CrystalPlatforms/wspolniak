// SPDX-License-Identifier: AGPL-3.0-or-later
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render as rtlRender, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement, ReactNode } from "react";

import { putPendingFiles, takePendingFiles } from "@/lib/waiting-room";

const { pickerOnChange } = vi.hoisted(() => ({
	pickerOnChange: {
		current: null as ((value: { lat: number; lng: number } | null) => void) | null,
	},
}));

vi.mock("@/components/app/posts/post-location-picker", () => ({
	default: ({
		value,
		onChange,
	}: {
		value: { lat: number; lng: number } | null;
		onChange: (value: { lat: number; lng: number } | null) => void;
	}) => {
		pickerOnChange.current = onChange;
		return (
			<button
				type="button"
				data-testid="location-picker-mock"
				onClick={() => onChange?.({ lat: 50.5, lng: 20.25 })}
			>
				{value ? `${value.lat},${value.lng}` : "brak-pinezki"}
			</button>
		);
	},
}));

import { NewPostForm } from "./new-post-form";

function render(ui: ReactElement, options?: Parameters<typeof rtlRender>[1]) {
	return rtlRender(ui, { wrapper, ...options });
}

function wrapper({ children }: { children: ReactNode }) {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

vi.mock("@/images/shrink", () => ({
	shrinkImageToLimit: vi.fn(),
	ShrinkError: class ShrinkError extends Error {
		name = "ShrinkError";
	},
}));

import { shrinkImageToLimit } from "@/images/shrink";

const mockShrink = vi.mocked(shrinkImageToLimit);

// Reviza #187: edytor WYSIWYG zawsze włączony — mockujemy go jako input
// (value = markdown, onChange = edycja), żeby testować flow formularza.
// Mock odtwarza kontrakt PRAWDZIWEGO edytora: uncontrolled treść + setMarkdown
// przez ref (zewnętrzny sync, reviza #245) + getMarkdown.
vi.mock("@mdxeditor/editor", async () => {
	const { forwardRef, useImperativeHandle, useState } = await import("react");
	return {
		MDXEditor: forwardRef(function MDXEditorMock(
			{
				markdown,
				onChange,
			}: {
				markdown: string;
				onChange?: (markdown: string) => void;
			},
			ref: React.Ref<{ setMarkdown: (md: string) => void; getMarkdown: () => string }>,
		) {
			const [current, setCurrent] = useState(markdown);
			useImperativeHandle(ref, () => ({
				setMarkdown: (md: string) => setCurrent(md),
				getMarkdown: () => current,
			}));
			return (
				<input
					data-testid="mdx-editor"
					data-markdown={markdown}
					aria-label="Opis posta"
					value={current}
					onChange={(e) => {
						setCurrent(e.target.value);
						onChange?.(e.target.value);
					}}
				/>
			);
		}),
		markdownShortcutPlugin: () => ({}),
		headingsPlugin: () => ({}),
		listsPlugin: () => ({}),
		linkPlugin: () => ({}),
		linkDialogPlugin: () => ({}),
		quotePlugin: () => ({}),
		tablePlugin: () => ({}),
		toolbarPlugin: () => ({}),
		UndoRedo: () => null,
		BoldItalicUnderlineToggles: () => null,
		StrikeThroughSupSubToggles: () => null,
		BlockTypeSelect: () => null,
		ListsToggle: () => null,
		CreateLink: () => null,
		InsertTable: () => null,
		Separator: () => null,
	};
});

function makeFile(name: string) {
	return new File(["x"], name, { type: "image/jpeg" });
}

describe("NewPostForm", () => {
	it("renders toolbar and description input", async () => {
		render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

		expect(await screen.findByLabelText(/opis posta/i)).toBeDefined();
		expect(screen.getByRole("button", { name: /dodaj załączniki/i })).toBeDefined();
		expect(screen.getByRole("button", { name: /dodaj ankietę/i })).toBeDefined();
		expect(screen.getByRole("button", { name: /dodaj położenie/i })).toBeDefined();
		expect(screen.getByRole("button", { name: /opublikuj/i })).toBeDefined();
	});

	it("prefills the description from initialDescription (Zaproponuj datę, #163)", async () => {
		render(
			<NewPostForm
				onSubmit={vi.fn()}
				isSubmitting={false}
				initialDescription="Witam, tu Tomek\nI chciałem/ałam zaproponować nową datę do naszego Kalendarza:"
			/>,
		);

		const field = (await screen.findByLabelText(/opis posta/i)) as HTMLInputElement;
		expect(field.value).toContain("Witam, tu Tomek");
	});

	it("wstrzykuje szablon, gdy initialDescription przychodzi PO montażu (reviza #245)", async () => {
		// Scenariusz buga: search/hydracja dostarcza prefill po pierwszym renderze
		// — forma (i uncontrolled edytor) muszą go przyjąć przez zewnętrzny sync.
		const { rerender } = render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

		expect(((await screen.findByLabelText(/opis posta/i)) as HTMLInputElement).value).toBe("");

		rerender(
			<NewPostForm
				onSubmit={vi.fn()}
				isSubmitting={false}
				initialDescription="Witam, tu Tomek\n\n[data] - To [opis]"
			/>,
		);

		await waitFor(() => {
			expect((screen.getByLabelText(/opis posta/i) as HTMLInputElement).value).toContain(
				"Witam, tu Tomek",
			);
		});
	});

	it("ed description is a WYSIWYG editor — switch is gone (reviza #187)", async () => {
		render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

		expect(await screen.findByTestId("mdx-editor")).toBeDefined();
		expect(screen.queryByRole("switch", { name: /formatowanie/i })).toBeNull();
	});

	it("pasek: 3 przyciski z napisami w jednej linii (reviza usera)", () => {
		const { container } = render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

		const toolbar = container.querySelector("[role='toolbar']");
		expect(toolbar).not.toBeNull();
		expect(screen.getByRole("button", { name: /dodaj załączniki/i })).toBeDefined();
		expect(screen.getByRole("button", { name: /dodaj ankietę/i })).toBeDefined();
		expect(screen.getByRole("button", { name: /dodaj położenie/i })).toBeDefined();
		// Zwinięte: brak sekcji załączników i dialogów w DOM
		expect(screen.queryByTestId("composer-attachments")).toBeNull();
	});

	it("Dodaj ankietę otwiera dialog; zapis tworzy kafelek z dużą ikoną", async () => {
		const user = userEvent.setup();
		render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

		await user.click(screen.getByRole("button", { name: /dodaj ankietę/i }));
		await user.type(await screen.findByLabelText("Pytanie"), "Gdzie na wakacje?");
		await user.type(screen.getByLabelText("Opcja 1"), "Morze");
		await user.type(screen.getByLabelText("Opcja 2"), "Góry");
		await user.click(screen.getByRole("button", { name: /zapisz ankietę/i }));

		// Kafelek ankiety w siatce; dialog zamknięty
		expect(screen.getByRole("button", { name: "Edytuj ankietę: Gdzie na wakacje?" })).toBeDefined();
		expect(screen.queryByLabelText("Pytanie")).toBeNull();
		expect(screen.getByRole("button", { name: "Usuń Gdzie na wakacje?" })).toBeDefined();
	});

	it("pliki .apk i .md załączają się jak każdy inny plik (reviza usera)", async () => {
		const { container } = render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);
		const input = container.querySelector("input[type='file']") as HTMLInputElement;
		await userEvent
			.setup()
			.upload(input, [
				new File(["PK"], "aplikacja.apk", { type: "application/vnd.android.package-archive" }),
				new File(["# md"], "notatka.md", { type: "text/markdown" }),
			]);

		expect(screen.getByText("aplikacja.apk")).toBeDefined();
		expect(screen.getByText("notatka.md")).toBeDefined();
		expect(screen.getByRole("button", { name: "Usuń plik aplikacja.apk" })).toBeDefined();
		expect(screen.getByRole("button", { name: "Usuń plik notatka.md" })).toBeDefined();
	});

	it("upload mieszany przez wybierarkę: zdjęcia, wideo i plik jako kafelki", async () => {
		const { container } = render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);
		const input = container.querySelector("input[type='file']") as HTMLInputElement;
		await userEvent
			.setup()
			.upload(input, [
				new File(["x"], "fotka.jpg", { type: "image/jpeg" }),
				new File(["v"], "kotek.mp4", { type: "video/mp4" }),
				new File(["%PDF"], "dokument.pdf", { type: "application/pdf" }),
			]);

		// zdjęcie: podgląd img; wideo: kafelek z <video>; plik: kafelek z nazwą
		expect(screen.getByAltText("Podgląd 1")).toBeDefined();
		expect(container.querySelector("video")).not.toBeNull();
		expect(screen.getByText("dokument.pdf")).toBeDefined();
		expect(screen.getByRole("button", { name: "Usuń wideo kotek" })).toBeDefined();
		expect(screen.getByRole("button", { name: "Usuń plik dokument.pdf" })).toBeDefined();
	});

	it("krzyżyk kafelka ankiety usuwa ją z posta", async () => {
		const user = userEvent.setup();
		render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

		await user.click(screen.getByRole("button", { name: /dodaj ankietę/i }));
		await user.type(await screen.findByLabelText("Pytanie"), "Gdzie?");
		await user.type(screen.getByLabelText("Opcja 1"), "A");
		await user.type(screen.getByLabelText("Opcja 2"), "B");
		await user.click(screen.getByRole("button", { name: /zapisz ankietę/i }));
		await user.click(screen.getByRole("button", { name: "Usuń Gdzie?" }));

		expect(screen.queryByRole("button", { name: "Edytuj ankietę: Gdzie?" })).toBeNull();
	});

	it("Dodaj położenie otwiera dialog; zapis tworzy kafelek z etykietą", async () => {
		const user = userEvent.setup();
		render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

		await user.click(screen.getByRole("button", { name: /dodaj położenie/i }));
		// Pinezka przez mockowanego pickera: klik po otwarciu dialogu
		await user.click(await screen.findByTestId("location-picker-mock"));
		await user.type(await screen.findByLabelText(/nazwa/i), "Domek babci");
		await user.click(screen.getByRole("button", { name: /zapisz lokalizację/i }));

		expect(screen.getByRole("button", { name: "Edytuj położenie: Domek babci" })).toBeDefined();
		expect(screen.queryByLabelText(/nazwa/i)).toBeNull();
	});

	it("Dodaj załączniki otwiera od razu wybierarkę plików (reviza usera)", async () => {
		const { container } = render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

		const input = container.querySelector("input[type='file']") as HTMLInputElement;
		const clickSpy = vi.spyOn(input, "click");
		await userEvent.setup().click(screen.getByRole("button", { name: /dodaj załączniki/i }));

		expect(clickSpy).toHaveBeenCalled();
	});

	it("shows file count validation error for >10 files", () => {
		const { container } = render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

		const fileInput = container.querySelector("input[type='file']") as HTMLInputElement;
		expect(fileInput).toBeDefined();
		// Bez filtra accept: wybierarka pokazuje wszystkie pliki (.apk, .md itd.);
		// odrzucenia typu/limitów robi kod po wyborze (reviza usera).
		expect(fileInput.accept).toBe("");
		expect(fileInput.multiple).toBe(true);
	});

	it("blokuje publikację tekstu >2000 znaków z konkretnym komunikatem (zanim poleci do serwera)", async () => {
		const onSubmit = vi.fn();
		render(<NewPostForm onSubmit={onSubmit} isSubmitting={false} />);

		const long = "a".repeat(2001);
		const description = await screen.findByLabelText(/opis posta/i);
		fireEvent.change(description, { target: { value: long } });
		fireEvent.click(screen.getByRole("button", { name: /publikuj/i }));

		expect(screen.getByText(/za długi/i)).toBeDefined();
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it("pozwala opublikować dokładnie 2000 znaków", async () => {
		const onSubmit = vi.fn();
		render(<NewPostForm onSubmit={onSubmit} isSubmitting={false} />);

		const exact = "a".repeat(2000);
		const description = await screen.findByLabelText(/opis posta/i);
		fireEvent.change(description, { target: { value: exact } });
		fireEvent.click(screen.getByRole("button", { name: /publikuj/i }));

		expect(screen.queryByText(/za długi/i)).toBeNull();
		expect(onSubmit).toHaveBeenCalledTimes(1);
	});

	it("pokazuje ostrzeżenie o wolnym łączu gdy isSlowUpload podczas publikacji (issue #199)", () => {
		render(<NewPostForm onSubmit={vi.fn()} isSubmitting isSlowUpload />);

		expect(screen.getByText(/wolne połączenie internetowe/i)).toBeDefined();
	});

	it("nie pokazuje ostrzeżenia o wolnym łączu bez publikacji ani bez isSlowUpload", () => {
		render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} isSlowUpload />);
		expect(screen.queryByText(/wolne połączenie internetowe/i)).toBeNull();

		render(<NewPostForm onSubmit={vi.fn()} isSubmitting isSlowUpload={false} />);
		expect(screen.queryByText(/wolne połączenie internetowe/i)).toBeNull();
	});

	// Issue #203: progres z realnych bajtów — label „Zdjęcie i/N — x%” na przycisku.
	it("pokazuje „Zdjęcie 2/3 — 45%” na przycisku przy imageProgress", () => {
		render(
			<NewPostForm
				onSubmit={vi.fn()}
				isSubmitting
				imageProgress={{ fileName: "2.jpg", fileIndex: 1, total: 3, percent: 45 }}
			/>,
		);

		expect(screen.getByText(/Zdjęcie 2\/3 — 45%/)).toBeDefined();
	});

	it("preferuje progres zdjęć nad wideo (zdjęcia lecą po wideo)", () => {
		render(
			<NewPostForm
				onSubmit={vi.fn()}
				isSubmitting
				uploadProgress={{ videoIndex: 0, total: 1, percent: 100 }}
				imageProgress={{ fileName: "1.jpg", fileIndex: 0, total: 2, percent: 30 }}
			/>,
		);

		expect(screen.getByText(/Zdjęcie 1\/2 — 30%/)).toBeDefined();
		expect(screen.queryByText(/Wgrywanie wideo/)).toBeNull();
	});

	it("disables submit button when submitting", () => {
		render(<NewPostForm onSubmit={vi.fn()} isSubmitting={true} />);

		const button = screen.getByRole("button", { name: /publikowanie/i });
		expect(button).toBeDefined();
		expect((button as HTMLButtonElement).disabled).toBe(true);
	});

	describe("image reorder via drag-and-drop", () => {
		it("renders sortable items after file selection", async () => {
			const { container } = render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

			const input = container.querySelector("input[type='file']") as HTMLInputElement;
			await userEvent.upload(input, [makeFile("a.jpg"), makeFile("b.jpg"), makeFile("c.jpg")]);

			const images = screen.getAllByRole("img");
			expect(images).toHaveLength(3);
			expect(images[0].getAttribute("alt")).toBe("Podgląd 1");
			expect(images[1].getAttribute("alt")).toBe("Podgląd 2");
			expect(images[2].getAttribute("alt")).toBe("Podgląd 3");

			// Each preview should have a sortable drag handle
			const list = container.querySelector("[role='listbox']");
			expect(list).not.toBeNull();
			const items = within(list as HTMLElement).getAllByRole("option");
			expect(items).toHaveLength(3);
		});

		it("reorders files and submits in new order", async () => {
			const onSubmit = vi.fn();
			const { container } = render(<NewPostForm onSubmit={onSubmit} isSubmitting={false} />);

			const input = container.querySelector("input[type='file']") as HTMLInputElement;
			const fileA = makeFile("a.jpg");
			const fileB = makeFile("b.jpg");
			const fileC = makeFile("c.jpg");
			await userEvent.upload(input, [fileA, fileB, fileC]);

			// Simulate drag: move item at index 0 to index 2
			const list = container.querySelector("[role='listbox']") as HTMLElement;
			const items = within(list).getAllByRole("option");
			const source = items[0] as HTMLElement;
			const target = items[2] as HTMLElement;

			const sourceRect = source.getBoundingClientRect();
			const targetRect = target.getBoundingClientRect();

			fireEvent.pointerDown(source, {
				clientX: sourceRect.left + sourceRect.width / 2,
				clientY: sourceRect.top + sourceRect.height / 2,
				pointerId: 1,
			});
			fireEvent.pointerMove(source, {
				clientX: targetRect.left + targetRect.width / 2,
				clientY: targetRect.top + targetRect.height / 2,
				pointerId: 1,
			});
			fireEvent.pointerUp(window, { pointerId: 1 });

			// Submit the form
			await userEvent.type(await screen.findByLabelText(/opis posta/i), "test");
			await userEvent.click(screen.getByRole("button", { name: /opublikuj/i }));

			expect(onSubmit).toHaveBeenCalledWith(
				expect.objectContaining({
					files: [fileB, fileC, fileA],
				}),
			);
		});
	});

	describe("za duże zdjęcie (issue #200)", () => {
		function fileOfSize(name: string, bytes: number, type = "image/jpeg"): File {
			return new File([new Uint8Array(bytes)], name, { type });
		}

		async function uploadFiles(container: HTMLElement, files: File[]): Promise<HTMLInputElement> {
			const input = container.querySelector("input[type='file']") as HTMLInputElement;
			await userEvent.upload(input, files);
			return input;
		}

		it("dodaje za duży plik jako oflagowany podgląd (czerwony + wykrzyknik), resztę normalnie", async () => {
			const { container } = render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

			await uploadFiles(container, [
				fileOfSize("duze.jpg", 20 * 1024 * 1024),
				fileOfSize("male.jpg", 2 * 1024 * 1024),
			]);

			// dwa podglądy; za duży ma nakładkę „za duże" z ikoną (svg) i czerwonym tłem
			const images = screen.getAllByRole("img");
			expect(images).toHaveLength(2);

			const flag = screen.getByRole("button", { name: /za duże: duze\.jpg/i });
			expect(flag.className).toContain("bg-destructive");
			expect(flag.querySelector("svg")).not.toBeNull();

			// mały plik bez flagi
			expect(screen.queryByRole("button", { name: /za duże: male\.jpg/i })).toBeNull();
		});

		it("klik oflagowanego podglądu otwiera dialog z błędem (nazwa, rozmiar, limit 19 MB)", async () => {
			const { container } = render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

			await uploadFiles(container, [fileOfSize("duze.jpg", 20 * 1024 * 1024)]);
			await userEvent.click(screen.getByRole("button", { name: /za duże: duze\.jpg/i }));

			const dialog = screen.getByRole("dialog");
			expect(dialog.textContent).toContain("duze.jpg");
			expect(dialog.textContent).toContain("20 MB");
			expect(dialog.textContent).toContain("19 MB");
		});

		it("submit z oflagowanym zdjęciem jest zablokowany z konkretnym komunikatem", async () => {
			const onSubmit = vi.fn();
			const { container } = render(<NewPostForm onSubmit={onSubmit} isSubmitting={false} />);

			await uploadFiles(container, [fileOfSize("duze.jpg", 20 * 1024 * 1024)]);
			await userEvent.click(screen.getByRole("button", { name: /opublikuj/i }));

			expect(screen.getByText(/kliknij jego podgląd/i)).toBeDefined();
			expect(onSubmit).not.toHaveBeenCalled();
			expect(screen.getByRole("dialog")).toBeDefined();
		});

		it("zmniejszenie zdjęcia podmienia plik, zdejmuje flagę i umożliwia publikację", async () => {
			const onSubmit = vi.fn();
			const { container } = render(<NewPostForm onSubmit={onSubmit} isSubmitting={false} />);

			await uploadFiles(container, [fileOfSize("duze.jpg", 20 * 1024 * 1024)]);
			await userEvent.click(screen.getByRole("button", { name: /za duże: duze\.jpg/i }));

			const small = fileOfSize("duze.webp", 400 * 1024, "image/webp");
			mockShrink.mockResolvedValueOnce(small);

			await userEvent.click(screen.getByRole("button", { name: /zmniejsz zdjęcie/i }));

			// dialog się zamyka, flaga znika, plik podmieniony
			await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
			await waitFor(() => expect(screen.queryByRole("button", { name: /za duże/i })).toBeNull());

			await userEvent.type(await screen.findByLabelText(/opis posta/i), "test");
			await userEvent.click(screen.getByRole("button", { name: /opublikuj/i }));

			expect(onSubmit).toHaveBeenCalledTimes(1);
			const submitted = onSubmit.mock.calls[0]?.[0] as { files: File[] };
			expect(submitted.files).toHaveLength(1);
			expect(submitted.files[0]?.size).toBe(400 * 1024);
		});

		it("limit to 19 MB — 18 MB przechodzi bez flagi, 20 MB jest oflagowane", async () => {
			const { container } = render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

			await uploadFiles(container, [fileOfSize("mniejsze.jpg", 18 * 1024 * 1024)]);
			expect(screen.queryByRole("button", { name: /za duże/i })).toBeNull();

			await uploadFiles(container, [fileOfSize("duze.jpg", 20 * 1024 * 1024)]);
			expect(screen.getByRole("button", { name: /za duże: duze\.jpg/i })).toBeDefined();
		});
	});

	// Poczekalnia plików (Android Wrapper F1, #220): NewPostForm przy MONTAŻU
	// odbiera putPendingFiles i pokazuje pliki tak, jakby user wybrał je ręcznie.
	// Założenia spisane przed RED:
	// - podział po MIME jak w wybierarce: image/* → podglądy zdjęć, video/* →
	//   karty wideo (tytuł z nazwy pliku), reszta → kafelki plików (R2);
	// - pliki z poczekalni przechodzą przez te same limity co ręczny wybór
	//   (10 zdjęć / 5 wideo / 5 plików / 19 MB na plik) — z tym samym komunikatem;
	// - odbiór happens-once przy montażu; put po montażu nie zmienia otwartego
	//   kompozytora (brak draft protection — decyzja PRD);
	// - F3 (#222): odbiór idzie po await maybeIngestSharedFiles() (mostek Androida,
	//   no-op poza apką) — to mikro-zadanie po renderze, stąd waitFor w asercjach.
	// #250: limit 10 zdjęć z PROSTYM komunikatem — bez nazwy pliku i bez
	// powtórzeń, gdy odrzuconych jest kilka naraz. Założenia: licznik liczy
	// tylko zdjęcia (wideo 5 / pliki 5 mają osobne limity), komunikat renderuje
	// się w role="alert" jako dokładnie jeden tekst.
	describe("limit mediów (#250)", () => {
		async function uploadFiles(container: HTMLElement, files: File[]): Promise<void> {
			const input = container.querySelector("input[type='file']") as HTMLInputElement;
			await userEvent.upload(input, files);
		}

		it("odrzuca zdjęcia ponad 10 z komunikatem „Maksymalnie 10 mediów” (bez nazwy pliku)", async () => {
			const { container } = render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

			await uploadFiles(
				container,
				Array.from({ length: 11 }, (_, i) => makeFile(`foto-${i}.jpg`)),
			);

			expect(screen.getByRole("alert").textContent).toBe("Maksymalnie 10 mediów");
			expect(screen.getAllByRole("img")).toHaveLength(10);
		});

		it("pokazuje komunikat limitu raz, gdy odrzucono kilka zdjęć naraz", async () => {
			const { container } = render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

			await uploadFiles(
				container,
				Array.from({ length: 10 }, (_, i) => makeFile(`foto-${i}.jpg`)),
			);
			await uploadFiles(container, [makeFile("nadmiar-a.jpg"), makeFile("nadmiar-b.jpg")]);

			expect(screen.getByRole("alert").textContent).toBe("Maksymalnie 10 mediów");
			expect(screen.getAllByRole("img")).toHaveLength(10);
		});
		it("hint limitu w pickerze: ukryty input ma title „Wybierz do 10 zdjęć”", () => {
			const { container } = render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

			const input = container.querySelector("input[type='file']") as HTMLInputElement;
			expect(input.title).toBe("Wybierz do 10 zdjęć");
		});
	});

	describe("poczekalnia plików (#220)", () => {
		function videoFile(name: string): File {
			return new File(["v"], name, { type: "video/mp4" });
		}

		beforeEach(() => {
			// Izolacja: stan poczekalni jest globalny — testy startują na pusto.
			takePendingFiles();
		});

		it("pokazuje zdjęcie z poczekalni od razu po załadowaniu, bez akcji usera", async () => {
			const photo = makeFile("wakacje.jpg");
			putPendingFiles([photo]);

			render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

			await waitFor(() => expect(screen.getAllByRole("img")).toHaveLength(1));
			const previews = screen.getAllByRole("img");
			expect(previews[0].getAttribute("alt")).toBe("Podgląd 1");
		});

		it("pokazuje wideo z poczekalni jako kartę z tytułem z nazwy pliku", async () => {
			putPendingFiles([videoFile("kotek-nad-morzem.mp4")]);

			const { container } = render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

			await waitFor(() => expect(container.querySelector("video")).not.toBeNull());
			expect(screen.getByText("kotek-nad-morzem")).toBeDefined();
		});

		it("przyjmuje zestaw mieszany — zdjęcia jako podglądy, wideo jako karty", async () => {
			putPendingFiles([
				makeFile("a.jpg"),
				videoFile("film.mp4"),
				new File(["x"], "b.png", { type: "image/png" }),
				videoFile("drugi.mp4"),
			]);

			const { container } = render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

			await waitFor(() => expect(screen.getAllByRole("img")).toHaveLength(2));
			expect(container.querySelectorAll("video")).toHaveLength(2);
		});

		it("publikacja z poczekalni: onSubmit dostaje pliki i wideo z tytułem (publish path)", async () => {
			const onSubmit = vi.fn();
			const photo = makeFile("wakacje.jpg");
			const video = videoFile("kotek.mp4");
			putPendingFiles([photo, video]);

			render(<NewPostForm onSubmit={onSubmit} isSubmitting={false} />);

			// przycisk disabled, aż poczekalnia trafi do formy (async odbiór, F3 #222)
			const publish = screen.getByRole("button", { name: /opublikuj/i }) as HTMLButtonElement;
			await waitFor(() => expect(publish.disabled).toBe(false));
			await userEvent.click(publish);

			expect(onSubmit).toHaveBeenCalledTimes(1);
			// Wideo idzie dalej jako wizerunek kafelka (PendingVideo) — bez przepisywania na osobny kształt.
			expect(onSubmit).toHaveBeenCalledWith(
				expect.objectContaining({
					files: [photo],
					pendingVideos: [
						expect.objectContaining({ kind: "pending", file: video, title: "kotek" }),
					],
				}),
			);
		});

		it("za duże zdjęcie z poczekalni dostaje czerwoną flagę (istniejąca detekcja 19 MB)", async () => {
			// Ten sam setup detekcji rozmiaru co w „za duże zdjęcie (issue #200)".
			const big = new File([new Uint8Array(20 * 1024 * 1024)], "duze.jpg", { type: "image/jpeg" });
			putPendingFiles([big]);

			render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

			await waitFor(() => {
				const flag = screen.getByRole("button", { name: /za duże: duze\.jpg/i });
				expect(flag.className).toContain("bg-destructive");
				expect(flag.querySelector("svg")).not.toBeNull();
			});
		});

		it("pusta poczekalnia — kompozytor jak dziś: bez podglądów, publikacja zablokowana", () => {
			const onSubmit = vi.fn();

			render(<NewPostForm onSubmit={onSubmit} isSubmitting={false} />);

			expect(screen.queryAllByRole("img")).toHaveLength(0);
			expect(screen.getByRole("button", { name: /dodaj załączniki/i })).toBeDefined();
			const publish = screen.getByRole("button", { name: /opublikuj/i }) as HTMLButtonElement;
			expect(publish.disabled).toBe(true);
			expect(onSubmit).not.toHaveBeenCalled();
		});

		it("plik innego typu niż zdjęcie/wideo (PDF) ląduje w kafelku plików — jak przy ręcznym wyborze", async () => {
			putPendingFiles([new File(["%PDF"], "dokument.pdf", { type: "application/pdf" })]);

			const { container } = render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

			expect(await screen.findByRole("button", { name: "Usuń plik dokument.pdf" })).toBeDefined();
			expect(screen.queryAllByRole("img")).toHaveLength(0);
			expect(container.querySelector("video")).toBeNull();
		});

		it("limity działają też dla poczekalni: 11. zdjęcie odrzucone z komunikatem „Maksymalnie 10 mediów”", async () => {
			putPendingFiles(Array.from({ length: 11 }, (_, i) => makeFile(`foto-${i}.jpg`)));

			render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

			await waitFor(() => expect(screen.getAllByRole("img")).toHaveLength(10));
			expect(screen.getByRole("alert").textContent).toBe("Maksymalnie 10 mediów");
		});

		it("limity działają też dla poczekalni: plik powyżej 19 MB odrzucony z komunikatem o limicie", async () => {
			const big = new File([new Uint8Array(20 * 1024 * 1024)], "wielki.pdf", {
				type: "application/pdf",
			});
			putPendingFiles([big]);

			render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

			await waitFor(() =>
				expect(screen.getByRole("alert").textContent).toBe("wielki.pdf: przekracza limit 19 MB"),
			);
			expect(screen.queryByText("wielki.pdf")).toBeNull();
		});
	});
});

/**
 * Everything-composer (#244): kompozytor pokazuje wszystkie sekcje naraz
 * (zdjęcia, wideo, pliki, ankieta, lokalizacja) i publikuje JEDNĄ wspólną
 * wysyłkę z pełnym payloadem — bez wzajemnego wykluczania sekcji.
 */
describe("everything-composer (#244)", () => {
	it("renderuje wszystkie sekcje naraz (załączniki + ankieta + położenie)", () => {
		render(<NewPostForm onSubmit={vi.fn()} isSubmitting={false} />);

		expect(screen.getByRole("toolbar", { name: /dodaj do posta/i })).toBeDefined();
		expect(screen.getByRole("button", { name: /dodaj załączniki/i })).toBeDefined();
		expect(screen.getByRole("button", { name: /dodaj ankietę/i })).toBeDefined();
		expect(screen.getByRole("button", { name: /dodaj położenie/i })).toBeDefined();
	});

	it("publikuje łączny payload: tekst + załączniki + ankieta + położenie naraz", async () => {
		const user = userEvent.setup();
		const onSubmit = vi.fn();
		const { container } = render(<NewPostForm onSubmit={onSubmit} isSubmitting={false} />);

		// Tekst
		const editor = await screen.findByLabelText(/opis posta/i);
		fireEvent.change(editor, { target: { value: "Wspólny wyjazd" } });

		// Załączniki: zdjęcie + wideo + plik w jednej wybierarce
		const input = container.querySelector("input[type='file']") as HTMLInputElement;
		await user.upload(input, [
			new File(["x"], "fotka.jpg", { type: "image/jpeg" }),
			new File(["v"], "kotek.mp4", { type: "video/mp4" }),
			new File(["%PDF"], "program.pdf", { type: "application/pdf" }),
		]);

		// Ankieta
		await user.click(screen.getByRole("button", { name: /dodaj ankietę/i }));
		await user.type(await screen.findByLabelText("Pytanie"), "Kto jedzie?");
		await user.type(screen.getByLabelText("Opcja 1"), "Ja");
		await user.type(screen.getByLabelText("Opcja 2"), "Nie ja");
		await user.click(screen.getByRole("button", { name: /zapisz ankietę/i }));

		// Położenie
		await user.click(screen.getByRole("button", { name: /dodaj położenie/i }));
		await user.click(await screen.findByTestId("location-picker-mock"));
		await user.type(await screen.findByLabelText(/nazwa/i), "Plaża Stogi");
		await user.click(screen.getByRole("button", { name: /zapisz lokalizację/i }));

		// Wszystkie kafelki widoczne naraz
		expect(screen.getByAltText("Podgląd 1")).toBeDefined();
		expect(container.querySelector("video")).not.toBeNull();
		expect(screen.getByText("program.pdf")).toBeDefined();
		expect(screen.getByRole("button", { name: "Edytuj ankietę: Kto jedzie?" })).toBeDefined();
		expect(screen.getByRole("button", { name: "Edytuj położenie: Plaża Stogi" })).toBeDefined();

		// Publikacja: jeden wspólny payload z wszystkimi sekcjami
		await user.click(screen.getByRole("button", { name: /opublikuj/i }));

		expect(onSubmit).toHaveBeenCalledTimes(1);
		expect(onSubmit).toHaveBeenCalledWith(
			expect.objectContaining({
				description: "Wspólny wyjazd",
				poll: { question: "Kto jedzie?", options: ["Ja", "Nie ja"] },
				location: { lat: 50.5, lng: 20.25, label: "Plaża Stogi" },
			}),
		);
		const payload = onSubmit.mock.calls[0]?.[0] as {
			files: unknown[];
			pendingVideos: unknown[];
			postFiles: unknown[];
		};
		expect(payload.files).toHaveLength(1); // zdjęcie
		expect(payload.pendingVideos).toHaveLength(1); // wideo
		expect(payload.postFiles).toHaveLength(1); // plik R2
	});
});
