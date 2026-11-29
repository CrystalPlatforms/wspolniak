// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Założenia zakodowane w testach (stan na RED):
 * - Choreografię prowadzi strona posta (#147) — CommentSection dostaje `reveal`
 *   (czy etap `comments` odsłonięty). Default `true` = używanie poza choreografią.
 * - `reveal=false` → szkielety linii zamiast listy i formularza (dane dalej
 *   lecą w tle — fetch nie jest blokowany, tylko prezentacja czeka).
 * - `commentsQueryOptions` współdzieli klucz między sekcją a stroną (dedup
 *   TanStack Query) — test blokuje jego kształt.
 * - CommentItem zamockowany — testujemy sekcję, nie wnętrza elementu.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { type CommentThread, commentKeys } from "@/api/comments";
import { CommentSection, commentsQueryOptions } from "./comment-section";

vi.mock("@/components/app/comments/comment-item", () => ({
	CommentItem: ({ comment }: { comment: CommentThread }) => (
		<div data-testid="comment-item">
			<span>{comment.author.name}</span>
			{comment.body}
		</div>
	),
}));

function createWrapper() {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return function Wrapper({ children }: { children: ReactNode }) {
		return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
	};
}

function makeComment(id: string, body: string): CommentThread {
	return {
		id,
		postId: "p1",
		authorId: "u2",
		body,
		parentId: null,
		createdAt: "2026-08-21T12:00:00.000Z",
		updatedAt: "2026-08-21T12:00:00.000Z",
		author: { id: "u2", name: "Kasia" },
		replies: [],
	};
}

const comments = [makeComment("c1", "Pierwszy komentarz"), makeComment("c2", "Drugi komentarz")];

beforeEach(() => {
	vi.stubGlobal(
		"fetch",
		vi.fn().mockResolvedValue({
			ok: true,
			json: () => Promise.resolve({ data: comments }),
		}),
	);
});

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

describe("CommentSection — choreografia widoku posta (#147)", () => {
	it("reveal=false: szkielety linii zamiast listy i formularza", () => {
		render(
			<CommentSection
				postId="p1"
				currentUserId="u1"
				currentUserName="Ania"
				currentUserRole="member"
				reveal={false}
			/>,
			{ wrapper: createWrapper() },
		);

		expect(screen.getByTestId("skeleton-comments")).toBeTruthy();
		expect(screen.queryByText(/skomentuj/i)).toBeNull();
		expect(screen.queryAllByTestId("comment-item")).toHaveLength(0);
	});

	it("default (reveal=true): lista komentarzy z licznikiem + formularz", async () => {
		render(
			<CommentSection
				postId="p1"
				currentUserId="u1"
				currentUserName="Ania"
				currentUserRole="member"
			/>,
			{ wrapper: createWrapper() },
		);

		expect(await screen.findByText("Komentarze (2)")).toBeTruthy();
		expect(screen.getAllByTestId("comment-item")).toHaveLength(2);
		expect(screen.getByRole("button", { name: /skomentuj/i })).toBeTruthy();
	});

	it("commentsQueryOptions: stały klucz współdzielony ze stroną posta", () => {
		expect(commentsQueryOptions("p1").queryKey).toEqual(commentKeys.list("p1"));
	});

	it("optymistyczny komentarz pokazuje od razu imię zalogowanego autora, zanim odpowie serwer", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn((_url: string, init?: RequestInit) =>
				init?.method === "POST"
					? new Promise(() => {})
					: Promise.resolve({ ok: true, json: () => Promise.resolve({ data: comments }) }),
			),
		);
		render(
			<CommentSection
				postId="p1"
				currentUserId="u1"
				currentUserName="Ania"
				currentUserRole="member"
			/>,
			{ wrapper: createWrapper() },
		);
		await screen.findByText("Komentarze (2)");

		fireEvent.change(screen.getByPlaceholderText(/napisz komentarz/i), {
			target: { value: "Cześć!" },
		});
		fireEvent.click(screen.getByRole("button", { name: /skomentuj/i }));

		// onMutate (anulowanie zapytania → wpis do cache) leci asynchronicznie po kliku.
		await waitFor(() => expect(screen.getAllByTestId("comment-item")).toHaveLength(3));
		const optimistic = screen.getAllByTestId("comment-item")[2];
		expect(optimistic?.textContent).toBe("AniaCześć!");
	});
});
