// SPDX-License-Identifier: AGPL-3.0-or-later
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { makePost, makePostImage } from "@/test/post-fixture";
import { PostView } from "./post-view";

// PostActions używa useNavigate (TanStack Router) — stub bez routera.
vi.mock("@tanstack/react-router", () => ({
	Link: ({ to, children, ...rest }: Record<string, unknown> & { to: string }) => (
		<a href={to} {...(rest as object)}>
			{children as ReactNode}
		</a>
	),
	useNavigate: () => vi.fn(),
}));

function createWrapper() {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return function Wrapper({ children }: { children: ReactNode }) {
		return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
	};
}

const session = { currentUserId: "u1", currentUserRole: "member" as const };

function renderView(post = makePost(), props: Partial<React.ComponentProps<typeof PostView>> = {}) {
	return render(<PostView post={post} imageAccountHash="hash-1" {...session} {...props} />, {
		wrapper: createWrapper(),
	});
}

// EmojiReactions fires reaction fetches on mount; stub them so tests don't hit the network.
beforeEach(() => {
	vi.stubGlobal(
		"fetch",
		vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ data: [] }) }),
	);
});

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

describe("PostView", () => {
	it("renders post with author, description, and images", async () => {
		renderView(
			makePost({
				description: "Wakacje nad morzem",
				author: { id: "u1", name: "Tomek" },
				images: [
					makePostImage({ cfImageId: "cf-aaa" }),
					makePostImage({ id: "img-2", cfImageId: "cf-bbb", displayOrder: 1 }),
				],
			}),
		);

		expect(screen.getByText("Tomek")).toBeDefined();
		// Opis renderuje się przez lazy boundary (issue #239) — asercja asynchroniczna.
		expect(await screen.findByText("Wakacje nad morzem")).toBeDefined();
		const images = screen.getAllByRole("img");
		expect(images).toHaveLength(2);
		// lazy: off-screen nie pobiera się do czasu zbliżenia do viewportu (#146)
		expect(images[0]?.getAttribute("loading")).toBe("lazy");
	});

	it("zdjęcie ma placeholder, który wygasa po załadowaniu (#146)", () => {
		renderView(makePost({ images: [makePostImage({ cfImageId: "cf-aaa" })] }));

		const img = screen.getByRole("img", { name: "Zdjęcie 1" });
		const overlay = img.closest("button")?.querySelector(".fade-image-placeholder");
		expect(overlay?.getAttribute("data-revealed")).toBe("false");

		fireEvent.load(img);
		expect(overlay?.getAttribute("data-revealed")).toBe("true");
	});

	it("renders post without description", () => {
		renderView(makePost({ description: null, images: [makePostImage()] }));

		expect(screen.getByText("Babcia")).toBeDefined();
		expect(screen.getAllByRole("img")).toHaveLength(1);
	});

	it("shows pin badge for a pinned post", () => {
		renderView(makePost({ pinned: true }));

		expect(screen.getByLabelText("Przypięty post")).toBeDefined();
	});

	it("renders a bookmark button in the header next to reactions", async () => {
		renderView();

		// Przycisk zakładki w nagłówku posta (jak w feedzie) — #128.
		expect(await screen.findByRole("button", { name: /zapisz do biblioteki/i })).toBeDefined();
	});

	it("klik na zdjęcie otwiera lightbox z „Dodaj do albumu” i „Pobierz”", async () => {
		renderView(makePost({ images: [makePostImage({ cfImageId: "cf-aaa" })] }));

		fireEvent.click(screen.getByRole("button", { name: "Otwórz zdjęcie 1" }));

		expect(await screen.findByRole("dialog")).toBeDefined();
		expect(screen.getByRole("button", { name: "Dodaj zdjęcie do albumu" })).toBeDefined();
		expect(screen.getByRole("button", { name: "Pobierz zdjęcie" })).toBeDefined();
	});

	it("pobranie zdjęcia pobiera wariant public z CDN", () => {
		const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 404 });
		vi.stubGlobal("fetch", fetchMock);
		vi.stubGlobal("window", { ...window, open: vi.fn() });
		renderView(makePost({ images: [makePostImage({ cfImageId: "cf-aaa" })] }));

		fireEvent.click(screen.getByRole("button", { name: "Pobierz zdjęcie 1" }));

		expect(fetchMock).toHaveBeenCalledWith("https://imagedelivery.net/hash-1/cf-aaa/public");
	});
});

// Założenia kontraktu (#171/#172): róg zdjęcia — przycisk „Dodaj do albumu"
// przy każdym zdjęciu, napis tylko na desktopie (mobile = ikona, rewizja usera).
// Wideo w poście: miniatura otwiera player w dialogu, bez „Dodaj do albumu".
describe("PostView — Dodaj do albumu (#171/#172)", () => {
	const post = makePost({
		images: [makePostImage({ cfImageId: "cf-aaa" })],
		videos: [{ youtubeVideoId: "abc", title: "Fiesta", thumbnailUrl: "https://img.example/t.jpg" }],
	});

	it("renders the photo corner add-to-album button", () => {
		renderView(post);

		const btn = screen.getByRole("button", { name: "Dodaj zdjęcie 1 do albumu" });
		expect(btn.textContent).toContain("Dodaj do albumu");
	});

	it("renders post videos as stacked independent players without add-to-album (Video v2 F4 #198)", () => {
		const first = renderView(post);

		// Każde wideo = własny player (poster z aria-label „Odtwórz wideo …").
		expect(screen.getByRole("button", { name: /odtwórz wideo fiesta/i })).not.toBeNull();
		expect(screen.queryByRole("button", { name: "Dodaj wideo do albumu" })).toBeNull();
		first.unmount();

		// Stacking: dwa wideo → dwa niezależne playery jeden pod drugim.
		const twoVideos = makePost({
			...post,
			videos: [
				...post.videos,
				{
					youtubeVideoId: "def456",
					title: "Drugi klip",
					thumbnailUrl: "https://img.example/2.jpg",
				},
			],
		});
		renderView(twoVideos);
		expect(screen.getAllByRole("button", { name: /odtwórz wideo/i })).toHaveLength(2);
	});
});
