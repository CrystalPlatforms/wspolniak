// SPDX-License-Identifier: AGPL-3.0-or-later
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { makePost } from "@/test/post-fixture";
import { formatPostDate, formatRelativeTime, PostHeader } from "./post-header";

/**
 * Nagłówek posta: autor + czas + (zapis do Biblioteki, „Kto zareagował”, menu akcji).
 * Menu „...” widzi tylko autor posta albo admin (core/authorization); przypinanie — tylko admin.
 */
vi.mock("@tanstack/react-router", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@tanstack/react-router")>();
	return { ...actual, useNavigate: () => () => {} };
});

function createWrapper() {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return function Wrapper({ children }: { children: ReactNode }) {
		return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
	};
}

const post = makePost({ authorId: "a1", author: { id: "a1", name: "Babcia" } });

function renderHeader(
	actor: { userId: string; role: "admin" | "member" },
	props: Partial<React.ComponentProps<typeof PostHeader>> = {},
) {
	return render(<PostHeader post={post} actor={actor} timeLabel="wczoraj" {...props} />, {
		wrapper: createWrapper(),
	});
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

describe("PostHeader", () => {
	it("pokazuje autora i czas w <time> z atrybutem dateTime", () => {
		renderHeader({ userId: "u1", role: "member" });

		expect(screen.getByText("Babcia")).toBeTruthy();
		const time = screen.getByText("wczoraj");
		expect(time.tagName).toBe("TIME");
		expect(time.getAttribute("datetime")).toBe("2026-08-21T12:00:00.000Z");
	});

	it("cudzy post: bez menu „...”, ale z zapisem do Biblioteki i „Kto zareagował”", () => {
		renderHeader({ userId: "u1", role: "member" });

		expect(screen.queryByRole("button", { name: "Opcje posta" })).toBeNull();
		expect(screen.getByRole("button", { name: "Kto zareagował" })).toBeTruthy();
		expect(screen.getByRole("button", { name: "Zapisz do Biblioteki" })).toBeTruthy();
	});

	it("własny post: menu „...” bez przypinania", async () => {
		const user = userEvent.setup();
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ data: [] }) }),
		);
		renderHeader({ userId: "a1", role: "member" });

		await user.click(screen.getByRole("button", { name: "Opcje posta" }));

		expect(screen.getByRole("menuitem", { name: "Edytuj" })).toBeTruthy();
		expect(screen.getByRole("menuitem", { name: "Usuń post" })).toBeTruthy();
		expect(screen.queryByRole("menuitem", { name: /przypnij post/i })).toBeNull();
	});

	it("admin na cudzym poście: menu z przypinaniem", async () => {
		const user = userEvent.setup();
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ data: [] }) }),
		);
		renderHeader({ userId: "admin-1", role: "admin" });

		await user.click(screen.getByRole("button", { name: "Opcje posta" }));

		expect(screen.getByRole("menuitem", { name: "Przypnij post" })).toBeTruthy();
	});

	it("showBookmark=false rezygnuje z przycisku zapisu (lazy #247)", () => {
		renderHeader({ userId: "u1", role: "member" }, { showBookmark: false });

		expect(screen.queryByRole("button", { name: "Zapisz do Biblioteki" })).toBeNull();
	});
});

describe("formaty czasu", () => {
	const NOW = new Date("2026-08-21T12:00:00.000Z");

	it("formatRelativeTime: przed chwilą, minuty, godziny, dni, dalej sama data", () => {
		expect(formatRelativeTime("2026-08-21T11:59:40.000Z", NOW)).toBe("przed chwilą");
		expect(formatRelativeTime("2026-08-21T11:55:00.000Z", NOW)).toBe("5 min temu");
		expect(formatRelativeTime("2026-08-21T09:00:00.000Z", NOW)).toBe("3 godz. temu");
		expect(formatRelativeTime("2026-08-19T12:00:00.000Z", NOW)).toBe("2 dn. temu");
		expect(formatRelativeTime("2026-08-01T12:00:00.000Z", NOW)).toBe(
			new Date("2026-08-01T12:00:00.000Z").toLocaleDateString("pl-PL"),
		);
	});

	it("formatPostDate: pełna data z godziną po polsku", () => {
		const formatted = formatPostDate("2026-08-21T12:00:00.000Z");
		expect(formatted).toMatch(/2026/);
		expect(formatted).toMatch(/\d{2}:\d{2}/);
	});
});
