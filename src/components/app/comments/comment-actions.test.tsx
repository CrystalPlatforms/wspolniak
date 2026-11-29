// SPDX-License-Identifier: AGPL-3.0-or-later
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { CommentActions } from "./comment-actions";

/**
 * Menu „..." komentarza (ActionsMenu) + dialogi edycji i usuwania (ConfirmDialog):
 * - Edytuj → textarea z treścią, Zapisz = PATCH z nową treścią, pusty tekst blokuje;
 * - Usuń → dialog potwierdzenia, „Usuń" = DELETE; 403 → komunikat o braku uprawnień.
 */
function createWrapper() {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return function Wrapper({ children }: { children: ReactNode }) {
		return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
	};
}

// Radix DropdownMenu needs PointerEvent + pointer-capture APIs, which jsdom lacks.
beforeEach(() => {
	window.PointerEvent = window.MouseEvent as never;
	Element.prototype.hasPointerCapture = () => false;
	Element.prototype.setPointerCapture = () => {};
	Element.prototype.releasePointerCapture = () => {};
});

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

function stubApi(respond: (method: string | undefined) => ResponseLike) {
	const fetchMock = vi.fn((_url: string, init?: RequestInit) =>
		Promise.resolve(respond(init?.method)),
	);
	vi.stubGlobal("fetch", fetchMock);
	return fetchMock;
}

type ResponseLike = { ok: boolean; status: number; json: () => Promise<unknown> };

const ok = (data: unknown): ResponseLike => ({
	ok: true,
	status: 200,
	json: () => Promise.resolve(data),
});

async function openMenu(user: ReturnType<typeof userEvent.setup>) {
	await user.click(screen.getByRole("button", { name: "Opcje komentarza" }));
}

describe("CommentActions", () => {
	it("usuń: menu → dialog potwierdzenia → DELETE na adresie komentarza", async () => {
		const user = userEvent.setup();
		const fetchMock = stubApi(() => ok({}));
		render(<CommentActions postId="p1" commentId="c1" body="Fajne!" />, {
			wrapper: createWrapper(),
		});

		await openMenu(user);
		await user.click(screen.getByRole("menuitem", { name: "Usuń" }));
		expect(await screen.findByText("Usuń komentarz")).toBeTruthy();

		await user.click(screen.getByRole("button", { name: "Usuń" }));

		await waitFor(() =>
			expect(fetchMock).toHaveBeenCalledWith(
				"/api/app/posts/p1/comments/c1",
				expect.objectContaining({ method: "DELETE" }),
			),
		);
		await waitFor(() => expect(screen.queryByText("Usuń komentarz")).toBeNull());
	});

	it("usuń: 403 pokazuje komunikat o braku uprawnień i dialog zostaje otwarty", async () => {
		const user = userEvent.setup();
		stubApi(() => ({
			ok: false,
			status: 403,
			json: () => Promise.resolve({ error: "Forbidden" }),
		}));
		render(<CommentActions postId="p1" commentId="c1" body="Fajne!" />, {
			wrapper: createWrapper(),
		});

		await openMenu(user);
		await user.click(screen.getByRole("menuitem", { name: "Usuń" }));
		await user.click(await screen.findByRole("button", { name: "Usuń" }));

		expect((await screen.findByRole("alert")).textContent).toBe(
			"Brak uprawnień do usunięcia tego komentarza",
		);
		expect(screen.getByText("Usuń komentarz")).toBeTruthy();
	});

	it("edytuj: textarea startuje z treścią, Zapisz wysyła PATCH z nową treścią", async () => {
		const user = userEvent.setup();
		const fetchMock = stubApi(() => ok({}));
		render(<CommentActions postId="p1" commentId="c1" body="Fajne!" />, {
			wrapper: createWrapper(),
		});

		await openMenu(user);
		await user.click(screen.getByRole("menuitem", { name: "Edytuj" }));
		const textarea = await screen.findByRole("textbox");
		expect(textarea).toHaveProperty("value", "Fajne!");

		await user.clear(textarea);
		await user.type(textarea, "Jeszcze fajniejsze!");
		await user.click(screen.getByRole("button", { name: "Zapisz" }));

		await waitFor(() =>
			expect(fetchMock).toHaveBeenCalledWith(
				"/api/app/posts/p1/comments/c1",
				expect.objectContaining({
					method: "PATCH",
					body: JSON.stringify({ body: "Jeszcze fajniejsze!" }),
				}),
			),
		);
		await waitFor(() => expect(screen.queryByText("Edytuj komentarz")).toBeNull());
	});

	it("edytuj: pusty tekst blokuje Zapisz", async () => {
		const user = userEvent.setup();
		render(<CommentActions postId="p1" commentId="c1" body="Fajne!" />, {
			wrapper: createWrapper(),
		});

		await openMenu(user);
		await user.click(screen.getByRole("menuitem", { name: "Edytuj" }));
		const textarea = await screen.findByRole("textbox");
		await user.clear(textarea);

		expect(screen.getByRole("button", { name: "Zapisz" }).hasAttribute("disabled")).toBe(true);
	});
});
