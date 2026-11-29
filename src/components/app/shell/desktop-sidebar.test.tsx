// SPDX-License-Identifier: AGPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { DesktopSidebar } from "./desktop-sidebar";

// Router pathname — system boundary (external framework).
let currentPathname = "/app";

vi.mock("@tanstack/react-router", () => ({
	Link: ({ to, className, children, ...rest }: ComponentProps<"a"> & { to: string }) => (
		<a href={to} className={className} {...rest}>
			{children}
		</a>
	),
	useLocation: () => ({ pathname: currentPathname }),
}));

function setPathname(pathname: string) {
	currentPathname = pathname;
}

describe("DesktopSidebar — Biblioteka nav link (#129)", () => {
	it("renders a Biblioteka nav link to /app/lib", () => {
		setPathname("/app");
		render(<DesktopSidebar />);

		const link = screen.getByRole("link", { name: /^biblioteka$/i });
		expect(link.getAttribute("href")).toBe("/app/lib");
	});

	it("highlights the Biblioteka link when on /app/lib", () => {
		setPathname("/app/lib");
		render(<DesktopSidebar />);

		const link = screen.getByRole("link", { name: /^biblioteka$/i });
		expect(link.getAttribute("class")).toContain("font-bold");
	});

	it("fills the bookmark icon white when Biblioteka is active", () => {
		setPathname("/app/lib");
		render(<DesktopSidebar />);

		const link = screen.getByRole("link", { name: /^biblioteka$/i });
		// currentColor = aktywny kolor tekstu (biały w trybie ciemnym) — wypełniona zakładka.
		expect(link.querySelector("svg")?.getAttribute("fill")).toBe("currentColor");
	});

	it("leaves the bookmark icon unfilled when Biblioteka is not active", () => {
		setPathname("/app");
		render(<DesktopSidebar />);

		const link = screen.getByRole("link", { name: /^biblioteka$/i });
		expect(link.querySelector("svg")?.getAttribute("fill")).toBe("none");
	});

	it("fills the Kalendarz icon when active", () => {
		setPathname("/app/calendar");
		render(<DesktopSidebar />);

		const link = screen.getByRole("link", { name: /^kalendarz$/i });
		expect(link.querySelector("svg")?.getAttribute("fill")).toBe("currentColor");
	});

	it("shows the Kalendarz nav link (#163)", () => {
		setPathname("/app");
		render(<DesktopSidebar />);

		expect(screen.queryByRole("link", { name: /^kalendarz$/i })).not.toBeNull();
	});

	it("highlights the Albumy link with the filled icon when active (nowa reviza: wszystkie wypełnione)", () => {
		setPathname("/app/albums");
		render(<DesktopSidebar />);

		const link = screen.getByRole("link", { name: /^albumy$/i });
		expect(link.getAttribute("class")).toContain("font-bold");
		// Nowa reviza usera: aktywna pozycja ma wariant Filled (PhotoFilled).
		expect(link.querySelector("svg")?.getAttribute("fill")).toBe("currentColor");
	});

	it("leaves the Albumy icon unfilled when not active", () => {
		setPathname("/app");
		render(<DesktopSidebar />);

		const link = screen.getByRole("link", { name: /^albumy$/i });
		expect(link.querySelector("svg")?.getAttribute("fill")).toBe("none");
	});
});

// F7 #176: flaga albums chowa pozycję „Albumy"; kropka „new" renderuje się
// obok etykiety, gdy useAlbumsNewDot() zwraca true (mock modułu albums-seen).
const mockUseAlbumsNewDot = vi.fn();
vi.mock("@/components/app/albums/albums-seen", () => ({
	useAlbumsNewDot: () => mockUseAlbumsNewDot() ?? false,
}));

describe("DesktopSidebar — flaga albums i kropka „new” (#176)", () => {
	it("renders the new-albums dot next to the Albumy label", () => {
		mockUseAlbumsNewDot.mockReturnValue(true);
		setPathname("/app");
		render(<DesktopSidebar />);

		const link = screen.getByRole("link", { name: /albumy/i });
		expect(link.querySelector("span[aria-hidden='true']")).not.toBeNull();
	});

	it("renders no dot when there are no new albums", () => {
		mockUseAlbumsNewDot.mockReturnValue(false);
		setPathname("/app");
		render(<DesktopSidebar />);

		const link = screen.getByRole("link", { name: /albumy/i });
		expect(link.querySelector("span[aria-hidden='true']")).toBeNull();
	});
});
