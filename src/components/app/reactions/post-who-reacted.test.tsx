// SPDX-License-Identifier: AGPL-3.0-or-later
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import type { ReactionTarget } from "@/db/post-reactions/reaction-types";
import { PostWhoReacted } from "./post-who-reacted";

/**
 * Założenia (rewizja HITL #161): przycisk „Kto zareagował" w nagłówku posta,
 * obok „Dodaj do Biblioteki". Klik otwiera dialog wszystkich typów pogrupowanych
 * (emoji + imiona), lista pobierana dopiero przy otwarciu.
 */

const POST_TARGET: ReactionTarget = { kind: "post", postId: "post-1" };

type ReactionUserDTO = {
	id: string;
	reactionType: string;
	user: { id: string; name: string } | null;
};

function createWrapper() {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return function Wrapper({ children }: { children: ReactNode }) {
		return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
	};
}

function stubUsers(users: ReactionUserDTO[]) {
	const fetchMock = vi.fn().mockImplementation((url: string) =>
		Promise.resolve({
			ok: true,
			json: () =>
				Promise.resolve({
					data: url.includes("/reactions/users") ? users : [],
				}),
		}),
	);
	vi.stubGlobal("fetch", fetchMock);
	return fetchMock;
}

describe("PostWhoReacted", () => {
	it("nie pobiera listy reakcji przed kliknięciem (fetch dopiero przy otwarciu)", () => {
		const fetchMock = stubUsers([]);
		render(<PostWhoReacted target={POST_TARGET} />, { wrapper: createWrapper() });

		expect(screen.getByRole("button", { name: "Kto zareagował" })).toBeTruthy();
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("opens the grouped dialog with emoji sections and names", async () => {
		const user = userEvent.setup();
		stubUsers([
			{ id: "r1", reactionType: "heart", user: { id: "u1", name: "Tomek" } },
			{ id: "r2", reactionType: "heart", user: { id: "u2", name: "Ala" } },
			{ id: "r3", reactionType: "flame", user: { id: "u3", name: "Kasia" } },
		]);
		render(<PostWhoReacted target={POST_TARGET} />, { wrapper: createWrapper() });

		await user.click(screen.getByRole("button", { name: "Kto zareagował" }));

		expect(await screen.findByText("Kto zareagował")).toBeTruthy();
		expect(screen.getByText("Tomek")).toBeTruthy();
		expect(screen.getByText("Ala")).toBeTruthy();
		expect(screen.getByText("Kasia")).toBeTruthy();
		// Sekcje z emoji (heart + flame jako obrazki).
		const imgs = document.querySelectorAll("img");
		const srcs = Array.from(imgs).map((img) => img.getAttribute("src"));
		expect(srcs).toContain("/emoji/heart.png");
		expect(srcs).toContain("/emoji/flame.png");
	});

	it("shows the empty state when nobody reacted", async () => {
		const user = userEvent.setup();
		stubUsers([]);
		render(<PostWhoReacted target={POST_TARGET} />, { wrapper: createWrapper() });

		await user.click(screen.getByRole("button", { name: "Kto zareagował" }));

		expect(await screen.findByText("Brak reakcji")).toBeTruthy();
	});
});
