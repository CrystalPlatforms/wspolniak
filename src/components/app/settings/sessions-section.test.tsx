// SPDX-License-Identifier: AGPL-3.0-or-later
// Założenia kontraktu UI — sekcja „Sesje" w Ustawieniach (#261):
// - Mock na granicy `@/api/sessions` (typowany klient HTTP = krawędź systemu);
//   testujemy interakcje użytkownika, nie surowy fetch.
// - `lastActiveAt` = new Date().toISOString() → formatRelativeTime deterministyczny
//   („przed chwilą"); test assertuje prefix „ostatnia aktywność:", nie względną datę.
// - Badge „to urządzenie" występuje dokładnie raz (tylko bieżąca sesja); tylko
//   wiersz bieżącej NIE dostaje przycisku „Wyloguj urządzenie".
// - Stan pusty pokrywa 0 sesji oraz przypadek „tylko bieżąca" („Tylko to urządzenie").
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fetchSessions, type MemberSession, revokeSession } from "@/api/sessions";
import { SessionsSection } from "./sessions-section";

vi.mock("@/api/sessions", () => ({
	fetchSessions: vi.fn(),
	revokeSession: vi.fn(),
}));

const mk = (id: string, deviceLabel: string, current: boolean): MemberSession => ({
	id,
	deviceLabel,
	lastActiveAt: new Date().toISOString(),
	current,
});

function initialSessions(): MemberSession[] {
	return [
		mk("s1", "Mac · Chrome", true),
		mk("s2", "iPhone · Safari", false),
		mk("s3", "Windows · Firefox", false),
	];
}

function renderSection() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<SessionsSection />
		</QueryClientProvider>,
	);
}

beforeEach(() => {
	vi.mocked(fetchSessions).mockReset();
	vi.mocked(revokeSession).mockReset();
});

describe("SessionsSection", () => {
	it("renders device rows with the badge only on the current session", async () => {
		vi.mocked(fetchSessions).mockResolvedValue(initialSessions());
		renderSection();

		expect(await screen.findByText("Mac · Chrome")).toBeDefined();
		expect(screen.getByText("iPhone · Safari")).toBeDefined();
		expect(screen.getByText("Windows · Firefox")).toBeDefined();
		expect(screen.getAllByText("to urządzenie")).toHaveLength(1);
		expect(screen.getAllByRole("button", { name: /wyloguj urządzenie/i })).toHaveLength(2);
		expect(screen.getAllByText(/ostatnia aktywność:/)).toHaveLength(3);
	});

	it("revokes a device after confirmation and refreshes the list", async () => {
		vi.mocked(fetchSessions)
			.mockResolvedValueOnce(initialSessions())
			.mockResolvedValueOnce([
				mk("s1", "Mac · Chrome", true),
				mk("s3", "Windows · Firefox", false),
			]);
		vi.mocked(revokeSession).mockResolvedValue(undefined);
		renderSection();
		await screen.findByText("Mac · Chrome");

		await userEvent.click(
			screen.getByRole("button", { name: "Wyloguj urządzenie iPhone · Safari" }),
		);
		await screen.findByText("Wylogować urządzenie?");
		await userEvent.click(screen.getByRole("button", { name: "Wyloguj" }));

		await waitFor(() => {
			expect(revokeSession).toHaveBeenCalledWith("s2");
			expect(fetchSessions).toHaveBeenCalledTimes(2);
			expect(screen.queryByText("iPhone · Safari")).toBeNull();
		});
	});

	it("cancelling the confirmation does not call the API", async () => {
		vi.mocked(fetchSessions).mockResolvedValue(initialSessions());
		renderSection();
		await screen.findByText("Mac · Chrome");

		await userEvent.click(
			screen.getByRole("button", { name: "Wyloguj urządzenie iPhone · Safari" }),
		);
		await screen.findByText("Wylogować urządzenie?");
		await userEvent.click(screen.getByRole("button", { name: "Anuluj" }));

		await waitFor(() => {
			expect(screen.queryByText("Wylogować urządzenie?")).toBeNull();
		});
		expect(revokeSession).not.toHaveBeenCalled();
		expect(screen.getByText("iPhone · Safari")).toBeDefined();
	});

	it("shows a Polish error and keeps the list when revoking fails", async () => {
		vi.mocked(fetchSessions).mockResolvedValue(initialSessions());
		vi.mocked(revokeSession).mockRejectedValue(new Error("Nie udało się wylogować urządzenia"));
		renderSection();
		await screen.findByText("Mac · Chrome");

		await userEvent.click(
			screen.getByRole("button", { name: "Wyloguj urządzenie iPhone · Safari" }),
		);
		await screen.findByText("Wylogować urządzenie?");
		await userEvent.click(screen.getByRole("button", { name: "Wyloguj" }));

		expect(await screen.findByText("Nie udało się wylogować urządzenia")).toBeDefined();
		expect(screen.getByText("iPhone · Safari")).toBeDefined();
		expect(fetchSessions).toHaveBeenCalledTimes(1);
	});

	it("shows the empty state when only the current session exists", async () => {
		vi.mocked(fetchSessions).mockResolvedValue([mk("s1", "Mac · Chrome", true)]);
		renderSection();

		expect(await screen.findByText("Tylko to urządzenie")).toBeDefined();
		expect(screen.queryByRole("button", { name: /wyloguj urządzenie/i })).toBeNull();
	});
});
