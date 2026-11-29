// SPDX-License-Identifier: AGPL-3.0-or-later
// Założenia kontraktu (#170): AlbumView pobiera GET /api/app/albums/:id i
// renderuje siatkę zdjęć W KOLEJNOŚCI DODAWANIA; klik w zdjęcie otwiera
// istniejący ImageLightbox (zoom + swipe) od tego zdjęcia.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { AlbumView } from "./album-view";

vi.mock("sonner", () => ({
	toast: { error: vi.fn() },
}));

vi.mock("@tanstack/react-router", () => ({
	useNavigate: () => vi.fn(),
}));

const mockToast = vi.mocked(toast);

const sampleDetail = {
	id: "album-1",
	creatorId: "u1",
	title: "Wakacje",
	coverItemId: null,
	createdAt: "2026-08-27T10:00:00.000Z",
	items: [
		{
			id: "item-1",
			albumId: "album-1",
			kind: "own_image",
			ref: "cf-1",
			createdAt: "2026-08-27T10:00:00.000Z",
		},
		{
			id: "item-2",
			albumId: "album-1",
			kind: "own_image",
			ref: "cf-2",
			createdAt: "2026-08-27T10:00:00.001Z",
		},
		{
			id: "item-3",
			albumId: "album-1",
			kind: "own_image",
			ref: "cf-3",
			createdAt: "2026-08-27T10:00:00.002Z",
		},
	],
};

function respond(status: number, body: unknown) {
	return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
}

/** fetch: GET detail → album; PATCH (okładka) i DELETE (element) → status z `mutations`. */
function mockAlbumApi(
	detail: typeof sampleDetail = sampleDetail,
	mutations: { patch?: number; remove?: number } = {},
) {
	return vi.fn().mockImplementation((url: string, init?: RequestInit) => {
		if (init?.method === "PATCH") {
			return respond(mutations.patch ?? 200, { error: "Forbidden" });
		}
		if (init?.method === "DELETE") {
			return respond(mutations.remove ?? 200, { error: "Internal Server Error" });
		}
		if (url.includes("/api/app/albums/album-1")) {
			return respond(200, { data: detail, meta: { imageAccountHash: "hash-1" } });
		}
		return respond(200, { data: [] });
	});
}

function createWrapper() {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return function Wrapper({ children }: { children: ReactNode }) {
		return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
	};
}

function renderView(albumId = "album-1") {
	render(<AlbumView albumId={albumId} currentUserId="u1" currentUserRole="member" />, {
		wrapper: createWrapper(),
	});
}

/** Otwiera menu „⋯" (Opcje albumu) — Radix renderuje pozycje dopiero po otwarciu. */
async function openActionsMenu() {
	const user = userEvent.setup();
	await user.click(screen.getByRole("button", { name: "Opcje albumu" }));
}

/** Otwiera menu pierwszego zdjęcia (twórca albumu widzi „Opcje elementu" na każdym kafelku). */
async function openFirstItemMenu() {
	const user = userEvent.setup();
	await user.click(screen.getAllByRole("button", { name: "Opcje elementu" })[0] as HTMLElement);
}

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("AlbumView", () => {
	it("renders the photo grid in add order", async () => {
		vi.stubGlobal("fetch", mockAlbumApi());
		renderView();

		await waitFor(() => {
			expect(screen.getByText("Wakacje")).not.toBeNull();
		});

		const photos = screen.getAllByRole("button", { name: /otwórz zdjęcie/i });
		expect(photos).toHaveLength(3);
		// Kolejność DOM = kolejność dodawania (created_at ASC z API).
		const alts = photos.map((p) => p.getAttribute("aria-label"));
		expect(alts).toEqual(["Otwórz zdjęcie 1", "Otwórz zdjęcie 2", "Otwórz zdjęcie 3"]);
	});

	it("shows the photo count in the header", async () => {
		vi.stubGlobal("fetch", mockAlbumApi());
		renderView();

		await waitFor(() => {
			expect(screen.getByText("3 zdjęć")).not.toBeNull();
		});
	});

	it("opens the lightbox at the tapped photo", async () => {
		vi.stubGlobal("fetch", mockAlbumApi());
		renderView();

		await waitFor(() => {
			expect(screen.getAllByRole("button", { name: /otwórz zdjęcie/i })).toHaveLength(3);
		});

		// Klik w 2. zdjęcie → lightbox startuje od niego.
		fireEvent.click(screen.getByRole("button", { name: "Otwórz zdjęcie 2" }));

		await waitFor(() => {
			const dialog = screen.getAllByRole("dialog");
			expect(dialog.length).toBeGreaterThan(0);
		});
		// Obraz w lightboxie to cf-2 (wariant public).
		const lightboxImg = screen.getAllByRole("dialog").at(-1)?.querySelector("img");
		expect(lightboxImg?.getAttribute("src")).toContain("hash-1/cf-2/public");
	});

	it("shows an error state when the album does not exist", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn().mockImplementation(() =>
				Promise.resolve({
					ok: false,
					status: 404,
					json: () => Promise.resolve({ error: "Not found" }),
				}),
			),
		);
		renderView("missing");

		await waitFor(() => {
			expect(screen.getByText(/nie znaleziono albumu/i)).not.toBeNull();
		});
	});

	it("hides the item menus from a member who cannot manage the album", async () => {
		vi.stubGlobal("fetch", mockAlbumApi());
		render(<AlbumView albumId="album-1" currentUserId="u-other" currentUserRole="member" />, {
			wrapper: createWrapper(),
		});

		await waitFor(() => {
			expect(screen.getAllByRole("button", { name: /otwórz zdjęcie/i })).toHaveLength(3);
		});
		expect(screen.queryByRole("button", { name: "Opcje elementu" })).toBeNull();
	});
});

// Empty state (#174): album opróżniony kaskadą (np. wszystkie elementy były
// pożyczone z usuniętego posta) istnieje dalej i renderuje komunikat.
describe("AlbumView — pusty album po kaskadzie (#174)", () => {
	it("renders the empty state when the album has no items", async () => {
		vi.stubGlobal("fetch", mockAlbumApi({ ...sampleDetail, items: [] }));
		renderView();

		await waitFor(() => {
			expect(screen.getByText("Ten album jest pusty.")).not.toBeNull();
		});
	});
});

// F6 #175: „Pobierz zawartość" (ZIP zdjęć) w menu albumu; pozycja chowa się,
// gdy nie ma czego pobrać (pusty album).
describe("AlbumView — akcje pobierania w menu (F6 #175)", () => {
	it("shows the ZIP item in the menu when the album has photos", async () => {
		vi.stubGlobal("fetch", mockAlbumApi());
		renderView();

		await waitFor(() => {
			expect(screen.getByRole("button", { name: "Opcje albumu" })).toBeTruthy();
		});
		await openActionsMenu();

		const zipItem = screen.getByRole("menuitem", { name: /pobierz zawartość/i });
		expect(zipItem.getAttribute("href")).toContain("/photos.zip");
	});

	it("hides the ZIP item when the album is empty", async () => {
		vi.stubGlobal("fetch", mockAlbumApi({ ...sampleDetail, items: [] }));
		renderView();

		await waitFor(() => {
			expect(screen.getByText("Ten album jest pusty.")).not.toBeNull();
		});
		await openActionsMenu();

		expect(screen.queryByRole("menuitem", { name: /pobierz zawartość/i })).toBeNull();
	});
});

// Akcje per element (#173) — twórca: okładka (PATCH) i usuń z albumu (DELETE).
// Błędy tych mutacji trafiają do toastu: 403 → brak uprawnień, reszta → stały komunikat.
describe("AlbumView — menu elementu (#173)", () => {
	it("sets the cover through PATCH and refetches the album", async () => {
		const fetchSpy = mockAlbumApi();
		vi.stubGlobal("fetch", fetchSpy);
		renderView();

		await waitFor(() => {
			expect(screen.getAllByRole("button", { name: "Opcje elementu" })).toHaveLength(3);
		});
		await openFirstItemMenu();
		await userEvent.setup().click(screen.getByRole("menuitem", { name: "Ustaw jako okładkę" }));

		await waitFor(() => {
			const patches = fetchSpy.mock.calls.filter(([, init]) => init?.method === "PATCH");
			expect(patches).toHaveLength(1);
		});
		const [[url, init]] = fetchSpy.mock.calls.filter(([, init]) => init?.method === "PATCH");
		expect(url).toBe("/api/app/albums/album-1");
		expect(JSON.parse(init?.body as string)).toEqual({ coverItemId: "item-1" });
		// Po sukcesie kafelek odświeża się z serwera (okładka = ten element).
		await waitFor(() => {
			const gets = fetchSpy.mock.calls.filter(([, init]) => init?.method === "GET");
			expect(gets.length).toBeGreaterThanOrEqual(2);
		});
	});

	it("removes the item through DELETE /items/:itemId", async () => {
		const fetchSpy = mockAlbumApi();
		vi.stubGlobal("fetch", fetchSpy);
		renderView();

		await waitFor(() => {
			expect(screen.getAllByRole("button", { name: "Opcje elementu" })).toHaveLength(3);
		});
		await openFirstItemMenu();
		await userEvent.setup().click(screen.getByRole("menuitem", { name: "Usuń z albumu" }));

		await waitFor(() => {
			const deletes = fetchSpy.mock.calls.filter(([, init]) => init?.method === "DELETE");
			expect(deletes).toHaveLength(1);
		});
		const [[url]] = fetchSpy.mock.calls.filter(([, init]) => init?.method === "DELETE");
		expect(url).toBe("/api/app/albums/album-1/items/item-1");
	});

	it("toasts the no-access message when setting the cover fails with 403", async () => {
		vi.stubGlobal("fetch", mockAlbumApi(sampleDetail, { patch: 403 }));
		renderView();

		await waitFor(() => {
			expect(screen.getAllByRole("button", { name: "Opcje elementu" })).toHaveLength(3);
		});
		await openFirstItemMenu();
		await userEvent.setup().click(screen.getByRole("menuitem", { name: "Ustaw jako okładkę" }));

		await waitFor(() => {
			expect(mockToast.error).toHaveBeenCalledWith("Brak uprawnień do zarządzania tym albumem");
		});
	});

	it("toasts the failure message when removing an item fails", async () => {
		vi.stubGlobal("fetch", mockAlbumApi(sampleDetail, { remove: 500 }));
		renderView();

		await waitFor(() => {
			expect(screen.getAllByRole("button", { name: "Opcje elementu" })).toHaveLength(3);
		});
		await openFirstItemMenu();
		await userEvent.setup().click(screen.getByRole("menuitem", { name: "Usuń z albumu" }));

		await waitFor(() => {
			expect(mockToast.error).toHaveBeenCalledWith("Nie udało się usunąć elementu z albumu");
		});
	});
});
