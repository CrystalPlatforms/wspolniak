// SPDX-License-Identifier: AGPL-3.0-or-later
// Założenia kontraktu (#173, reviza #187): formularz pobiera GET /api/app/albums/:id,
// „Zapisz zmiany" wysyła PATCH z tytułem, „Usuń album" — DELETE po potwierdzeniu,
// krzyżyk na zdjęciu — DELETE /items/:itemId. Błędy API pokazują stałe polskie
// komunikaty (403 → brak uprawnień) i nie nawigują.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AlbumEditForm } from "./album-edit-form";

const detail = {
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
	],
};

function respond(status: number, body: unknown) {
	return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
}

/** fetch: GET detail → album; PATCH / DELETE → status z `mutations` (200 = sukces). */
function mockAlbumApi(
	mutations: { patch?: number; removeItem?: number; removeAlbum?: number } = {},
) {
	return vi.fn().mockImplementation((url: string, init?: RequestInit) => {
		if (init?.method === "PATCH") return respond(mutations.patch ?? 200, { error: "Forbidden" });
		if (init?.method === "DELETE") {
			const removingItem = url.endsWith("/items/item-1");
			const status = removingItem ? (mutations.removeItem ?? 200) : (mutations.removeAlbum ?? 200);
			return respond(status, { error: "Forbidden" });
		}
		if (url.endsWith("/api/app/albums/album-1")) {
			return respond(200, { data: detail, meta: { imageAccountHash: "hash-1" } });
		}
		return respond(200, { data: [] });
	});
}

function renderForm(callbacks: { onSaved?: () => void; onDeleted?: () => void } = {}) {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	const onSaved = callbacks.onSaved ?? vi.fn();
	const onDeleted = callbacks.onDeleted ?? vi.fn();
	render(
		<QueryClientProvider client={queryClient}>
			<AlbumEditForm albumId="album-1" onSaved={onSaved} onDeleted={onDeleted} />
		</QueryClientProvider>,
	);
	return { onSaved, onDeleted };
}

/** Czeka na załadowanie albumu — tytuł z API ląduje w inpucie. */
async function waitForTitle() {
	await waitFor(() => {
		expect(screen.getByLabelText("Tytuł")).toHaveProperty("value", "Wakacje");
	});
}

function callsOf(fetchSpy: ReturnType<typeof mockAlbumApi>, method: string) {
	return fetchSpy.mock.calls.filter(
		([, init]) => (init as RequestInit | undefined)?.method === method,
	);
}

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("AlbumEditForm — zapis", () => {
	it("prefills the title and saves it through PATCH, then refetches and reports success", async () => {
		const fetchSpy = mockAlbumApi();
		vi.stubGlobal("fetch", fetchSpy);
		const { onSaved } = renderForm();
		await waitForTitle();

		fireEvent.change(screen.getByLabelText("Tytuł"), { target: { value: "Chorwacja" } });
		fireEvent.click(screen.getByRole("button", { name: /zapisz zmiany/i }));

		await waitFor(() => {
			expect(onSaved).toHaveBeenCalledTimes(1);
		});
		expect(callsOf(fetchSpy, "PATCH")).toEqual([
			[
				"/api/app/albums/album-1",
				expect.objectContaining({ body: JSON.stringify({ title: "Chorwacja" }) }),
			],
		]);
		// Lista i detal albumu (prefiks „albums") odświeżają się po zapisie.
		await waitFor(() => {
			expect(callsOf(fetchSpy, "GET").length).toBeGreaterThanOrEqual(2);
		});
	});

	it("shows the no-access message and stays on the screen when the rename fails with 403", async () => {
		vi.stubGlobal("fetch", mockAlbumApi({ patch: 403 }));
		const { onSaved } = renderForm();
		await waitForTitle();

		fireEvent.click(screen.getByRole("button", { name: /zapisz zmiany/i }));

		await waitFor(() => {
			expect(screen.getByRole("alert").textContent).toBe(
				"Brak uprawnień do zarządzania tym albumem",
			);
		});
		expect(onSaved).not.toHaveBeenCalled();
	});

	it("does not send a PATCH for an empty title", async () => {
		const fetchSpy = mockAlbumApi();
		vi.stubGlobal("fetch", fetchSpy);
		renderForm();
		await waitForTitle();

		fireEvent.change(screen.getByLabelText("Tytuł"), { target: { value: "   " } });
		expect(
			(screen.getByRole("button", { name: /zapisz zmiany/i }) as HTMLButtonElement).disabled,
		).toBe(true);
		expect(callsOf(fetchSpy, "PATCH")).toHaveLength(0);
	});
});

describe("AlbumEditForm — usuwanie elementu", () => {
	it("removes an existing item through DELETE /items/:itemId", async () => {
		const fetchSpy = mockAlbumApi();
		vi.stubGlobal("fetch", fetchSpy);
		renderForm();
		await waitForTitle();

		fireEvent.click(screen.getByRole("button", { name: "Usuń z albumu: zdjęcie cf-1" }));

		await waitFor(() => {
			expect(callsOf(fetchSpy, "DELETE")).toEqual([
				["/api/app/albums/album-1/items/item-1", expect.objectContaining({ method: "DELETE" })],
			]);
		});
	});

	it("shows the failure message when removing an item fails", async () => {
		vi.stubGlobal("fetch", mockAlbumApi({ removeItem: 500 }));
		renderForm();
		await waitForTitle();

		fireEvent.click(screen.getByRole("button", { name: "Usuń z albumu: zdjęcie cf-1" }));

		await waitFor(() => {
			expect(screen.getByRole("alert").textContent).toBe("Nie udało się usunąć elementu z albumu");
		});
	});
});

describe("AlbumEditForm — usuwanie albumu", () => {
	it("deletes the album after confirmation and reports it", async () => {
		const fetchSpy = mockAlbumApi();
		vi.stubGlobal("fetch", fetchSpy);
		const { onDeleted } = renderForm();
		await waitForTitle();

		fireEvent.click(screen.getByRole("button", { name: "Usuń album" }));
		fireEvent.click(await screen.findByRole("button", { name: "Usuń" }));

		await waitFor(() => {
			expect(onDeleted).toHaveBeenCalledTimes(1);
		});
		expect(callsOf(fetchSpy, "DELETE").map(([url]) => url)).toEqual(["/api/app/albums/album-1"]);
	});

	it("keeps the dialog open with the no-access message when deletion fails with 403", async () => {
		vi.stubGlobal("fetch", mockAlbumApi({ removeAlbum: 403 }));
		const { onDeleted } = renderForm();
		await waitForTitle();

		fireEvent.click(screen.getByRole("button", { name: "Usuń album" }));
		fireEvent.click(await screen.findByRole("button", { name: "Usuń" }));

		await waitFor(() => {
			expect(screen.getByRole("alert").textContent).toBe("Brak uprawnień do usunięcia tego albumu");
		});
		expect(screen.getByRole("dialog")).not.toBeNull();
		expect(onDeleted).not.toHaveBeenCalled();
	});
});
