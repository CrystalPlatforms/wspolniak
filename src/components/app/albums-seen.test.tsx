// SPDX-License-Identifier: AGPL-3.0-or-later
// Założenia F7 #176: stan „widziane" jest PER URZĄDZENIE (localStorage).
// Brak timestampu = „nic nie widziane" → kropka świeci (nagłośnienie sekcji)
// i gaśnie po markAlbumsSeen(). Kropka porównuje createdAt z GET /albums/newest.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import {
	getAlbumsSeenAtMs,
	markAlbumsSeen,
	useAlbumsNewDot,
	useAlbumsSeenAtMs,
} from "./albums-seen";

function DotProbe() {
	const seenAt = useAlbumsSeenAtMs();
	const showDot = useAlbumsNewDot();
	return (
		<div>
			<span data-testid="seen">{seenAt === null ? "null" : String(seenAt)}</span>
			<span data-testid="dot">{showDot ? "dot" : "none"}</span>
		</div>
	);
}

function renderProbe() {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	const view = render(
		<QueryClientProvider client={queryClient}>
			<DotProbe />
		</QueryClientProvider>,
	);
	return { ...view, queryClient };
}

function jsonResponse(payload: unknown, status = 200): Response {
	return new Response(JSON.stringify(payload), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

function mockNewestApi(createdAt: string | null, status = 200) {
	return vi.fn().mockImplementation((url: string) => {
		if (url.includes("/api/app/albums/newest")) {
			return Promise.resolve(
				jsonResponse(status === 200 ? { data: { createdAt } } : { error: "x" }, status),
			);
		}
		return Promise.resolve(jsonResponse({ data: null }));
	});
}

afterEach(() => {
	cleanup();
	window.localStorage.clear();
	vi.unstubAllGlobals();
});

describe("getAlbumsSeenAtMs / markAlbumsSeen (F7 #176)", () => {
	it("returns null when no timestamp is stored", () => {
		expect(getAlbumsSeenAtMs()).toBeNull();
	});

	it("stores and reads back a timestamp", () => {
		markAlbumsSeen();
		expect(getAlbumsSeenAtMs()).not.toBeNull();
	});
});

describe("useAlbumsNewDot (F7 #176)", () => {
	it("shows the dot when a newer album exists and no timestamp is stored", async () => {
		vi.stubGlobal("fetch", mockNewestApi("2026-08-28T10:00:00.000Z"));
		renderProbe();

		await waitFor(() => {
			expect(screen.getByTestId("dot").textContent).toBe("dot");
		});
	});

	it("hides the dot once albums were marked seen after the newest album", async () => {
		vi.stubGlobal("fetch", mockNewestApi("2026-08-28T10:00:00.000Z"));
		renderProbe();

		await waitFor(() => {
			expect(screen.getByTestId("dot").textContent).toBe("dot");
		});
		act(() => {
			markAlbumsSeen();
		});
		await waitFor(() => {
			expect(screen.getByTestId("dot").textContent).toBe("none");
		});
	});

	it("hides the dot when there are no albums at all", async () => {
		vi.stubGlobal("fetch", mockNewestApi(null));
		renderProbe();

		await waitFor(() => {
			expect(screen.getByTestId("dot").textContent).toBe("none");
		});
	});

	it("treats a failed newest-album request as no data instead of a query error", async () => {
		vi.stubGlobal("fetch", mockNewestApi("2026-08-28T10:00:00.000Z", 500));
		const { queryClient } = renderProbe();

		await waitFor(() => {
			const [query] = queryClient.getQueryCache().getAll();
			expect(query?.state.status).toBe("success");
			expect(query?.state.data).toBeNull();
		});
		expect(screen.getByTestId("dot").textContent).toBe("none");
	});
});
