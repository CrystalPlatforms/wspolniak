// SPDX-License-Identifier: AGPL-3.0-or-later
// Założenia kontraktu UI — sekcja „Sesje" w dialogu „i" członka (#262):
// - Sekcja pobiera sesje przy montażu (Radix montuje zawartość dialogu przy
//   otwarciu) — test renderuje ją bezpośrednio, bez opakowania w Dialog.
// - Odwołanie pojedynczej sesji idzie BEZ potwierdzenia (kontrakt); akcja masowa
//   wymaga ConfirmDialog z imieniem członka w opisie.
// - Brak sesji → „Brak aktywnych sesji"; przycisk masowy disabled przy < 2 sesjach.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
	type AdminMemberSession,
	fetchMemberSessions,
	revokeAllMemberSessions,
	revokeMemberSession,
} from "@/api/sessions";
import { MemberSessionsSection } from "./member-sessions-section";

vi.mock("@/api/sessions", () => ({
	fetchMemberSessions: vi.fn(),
	revokeMemberSession: vi.fn(),
	revokeAllMemberSessions: vi.fn(),
}));

const mk = (id: string, label: string): AdminMemberSession => ({
	id,
	deviceLabel: label,
	lastActiveAt: new Date().toISOString(),
	createdAt: "2026-12-01T10:00:00.000Z",
});

function twoSessions(): AdminMemberSession[] {
	return [mk("s1", "Mac · Chrome"), mk("s2", "iPhone · Safari")];
}

function renderSection() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<MemberSessionsSection memberId="m1" memberName="Kasia" />
		</QueryClientProvider>,
	);
}

beforeEach(() => {
	vi.mocked(fetchMemberSessions).mockReset();
	vi.mocked(revokeMemberSession).mockReset();
	vi.mocked(revokeAllMemberSessions).mockReset();
});

describe("MemberSessionsSection", () => {
	it("renders the member's sessions with activity and login date", async () => {
		vi.mocked(fetchMemberSessions).mockResolvedValue([
			mk("s1", "Mac · Chrome"),
			mk("s2", "iPhone · Safari"),
			mk("s3", "Windows · Firefox"),
		]);
		renderSection();

		expect(await screen.findByText("Mac · Chrome")).toBeDefined();
		expect(screen.getByText("iPhone · Safari")).toBeDefined();
		expect(screen.getByText("Windows · Firefox")).toBeDefined();
		expect(screen.getAllByText(/ostatnia aktywność:/)).toHaveLength(3);
		expect(screen.getAllByText(/zalogowano:/)).toHaveLength(3);
		const revokeAll = screen.getByRole("button", {
			name: "Odwołaj wszystkie urządzenia",
		}) as HTMLButtonElement;
		expect(revokeAll.disabled).toBe(false);
	});

	it("shows the empty state when the member has no sessions", async () => {
		vi.mocked(fetchMemberSessions).mockResolvedValue([]);
		renderSection();

		expect(await screen.findByText("Brak aktywnych sesji")).toBeDefined();
		const revokeAll = screen.getByRole("button", {
			name: "Odwołaj wszystkie urządzenia",
		}) as HTMLButtonElement;
		expect(revokeAll.disabled).toBe(true);
	});

	it("disables the mass action for a single session", async () => {
		vi.mocked(fetchMemberSessions).mockResolvedValue([mk("s1", "Mac · Chrome")]);
		renderSection();

		await screen.findByText("Mac · Chrome");
		const revokeAll = screen.getByRole("button", {
			name: "Odwołaj wszystkie urządzenia",
		}) as HTMLButtonElement;
		expect(revokeAll.disabled).toBe(true);
		expect(screen.getByRole("button", { name: "Odwołaj sesję Mac · Chrome" })).toBeDefined();
	});

	it("revokes one session and refreshes without closing", async () => {
		vi.mocked(fetchMemberSessions)
			.mockResolvedValueOnce(twoSessions())
			.mockResolvedValueOnce([mk("s1", "Mac · Chrome")]);
		vi.mocked(revokeMemberSession).mockResolvedValue(undefined);
		renderSection();
		await screen.findByText("Mac · Chrome");

		await userEvent.click(screen.getByRole("button", { name: "Odwołaj sesję iPhone · Safari" }));

		await waitFor(() => {
			expect(revokeMemberSession).toHaveBeenCalledWith("m1", "s2");
			expect(screen.queryByText("iPhone · Safari")).toBeNull();
		});
		expect(fetchMemberSessions).toHaveBeenCalledTimes(2);
		expect(screen.getByText("Sesje")).toBeDefined();
	});

	it("mass revoke requires confirmation with the member's name", async () => {
		vi.mocked(fetchMemberSessions).mockResolvedValueOnce(twoSessions()).mockResolvedValueOnce([]);
		vi.mocked(revokeAllMemberSessions).mockResolvedValue(2);
		renderSection();
		await screen.findByText("Mac · Chrome");

		await userEvent.click(screen.getByRole("button", { name: "Odwołaj wszystkie urządzenia" }));

		expect(revokeAllMemberSessions).not.toHaveBeenCalled();
		expect(await screen.findByText("Odwołać wszystkie urządzenia?")).toBeDefined();
		expect(screen.getByText(/Kasia/)).toBeDefined();

		await userEvent.click(screen.getByRole("button", { name: "Odwołaj wszystkie" }));

		expect(revokeAllMemberSessions).toHaveBeenCalledWith("m1");
		expect(await screen.findByText("Brak aktywnych sesji")).toBeDefined();
	});

	it("shows a Polish error and keeps the list when revoking fails", async () => {
		vi.mocked(fetchMemberSessions).mockResolvedValue(twoSessions());
		vi.mocked(revokeMemberSession).mockRejectedValue(
			new Error("Nie udało się odwołać sesji członka"),
		);
		renderSection();
		await screen.findByText("Mac · Chrome");

		await userEvent.click(screen.getByRole("button", { name: "Odwołaj sesję iPhone · Safari" }));

		expect(await screen.findByText("Nie udało się odwołać sesji członka")).toBeDefined();
		expect(screen.getByText("Mac · Chrome")).toBeDefined();
		expect(screen.getByText("iPhone · Safari")).toBeDefined();
	});
});
