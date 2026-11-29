// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Założenia zakodowane w testach (stan po rewizji, SPLASH_MIN_MS = 0 i
 * BOOT_SLIDE_MS = 0 — timery usunięte):
 * - splash znika w pierwszym efekcie, treść nie czeka na osiadnięcie pasków;
 *   oba hooki to „false przy pierwszym renderze, true po efekcie".
 * - Splash wygląda 1:1 jak ładujący się feed (PostCardSkeleton na tle aplikacji).
 * - NIE testujemy tu: okablowania pasków/klas CSS (HITL), wyglądu.
 */
import { render, screen } from "@testing-library/react";
import { BootSplash, BootSplashContent, useBootReveal, useBootSettled } from "./boot-splash";

describe("boot splash", () => {
	describe("BootSplashContent", () => {
		it("statyczny markup 1:1 jak ładujący się feed (bez tytułu i loadera)", () => {
			const { container } = render(<BootSplashContent />);

			expect(container.querySelector(".boot-splash")).not.toBeNull();
			// Karty szkieletu jak w feedzie — trzy na kolumnę (feed dokłada resztę).
			const cards = container.querySelectorAll(".boot-splash-skeleton article");
			expect(cards.length).toBe(3);
			expect(container.querySelector(".uib-dot")).toBeNull();
			expect(container.querySelector(".boot-splash-title")).toBeNull();
		});

		it("pokazuje powitanie Witaj + imię z sesji w nagłówku splasha", () => {
			const { container, getByText } = render(<BootSplashContent name="Tomek" />);

			expect(getByText(/^Witaj Tomek$/)).not.toBeNull();
			// Powitanie nie może być aria-hidden (to treść, nie dekoracja).
			expect(getByText(/^Witaj Tomek$/).closest("[aria-hidden='true']")).toBeNull();
			// Karty zostają dekoracyjne.
			expect(
				container.querySelector(".boot-splash-skeleton article")?.getAttribute("aria-hidden"),
			).toBe("true");
		});

		it("bez imienia nie renderuje nagłówka powitania", () => {
			const { container, queryByText } = render(<BootSplashContent />);

			expect(queryByText(/^Witaj/)).toBeNull();
			expect(container.querySelectorAll(".boot-splash-skeleton article").length).toBe(3);
		});
	});

	describe("BootSplash", () => {
		it("znika od razu po hydratacji — zero czekania, niezależnie od kolejności montażu", () => {
			const { container } = render(<BootSplash />);

			expect(container.querySelector(".boot-splash")).toBeNull();
		});

		it("remount po ukryciu nie utrzymuje splasha", () => {
			const { unmount, container } = render(<BootSplash />);
			unmount();

			const second = render(<BootSplash />);
			expect(second.container.querySelector(".boot-splash")).toBeNull();
			expect(container).toBeDefined();
		});
	});

	describe("useBootReveal", () => {
		function Probe() {
			const revealed = useBootReveal();
			return <div data-testid="reveal">{revealed ? "true" : "false"}</div>;
		}

		it("zwraca true od razu po montażu — paski nie czekają na splash", () => {
			render(
				<>
					<BootSplash />
					<Probe />
				</>,
			);

			expect(screen.getByTestId("reveal").textContent).toBe("true");
		});
	});

	describe("useBootSettled", () => {
		function SettledProbe() {
			const settled = useBootSettled();
			return <div data-testid="settled">{settled ? "true" : "false"}</div>;
		}

		it("true od razu — treść nie czeka na osiadnięcie pasków", () => {
			render(
				<>
					<BootSplash />
					<SettledProbe />
				</>,
			);

			expect(screen.getByTestId("settled").textContent).toBe("true");
		});
	});
});
