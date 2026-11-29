// SPDX-License-Identifier: AGPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import { LandingPage } from "./landing-page";

describe("LandingPage", () => {
	it("renders project name", () => {
		render(<LandingPage />);

		expect(screen.getByText("Wspólniak")).toBeDefined();
	});

	it("renders Polish description about family photo sharing", () => {
		render(<LandingPage />);

		expect(screen.getByText(/prywatne udostępnianie zdjęć/i)).toBeDefined();
	});

	it("renders deploy CTA (landing widzą tylko niezalogowani)", () => {
		render(<LandingPage />);

		expect(screen.getByRole("link", { name: /deploy to cloudflare/i })).toBeDefined();
	});

	it("points all repo links at CrystalPlatforms/wspolniak", () => {
		render(<LandingPage />);

		const repoUrl = "https://github.com/CrystalPlatforms/wspolniak";
		const deploy = screen.getByRole("link", { name: /deploy to cloudflare/i });
		const github = screen.getByRole("link", { name: /^github$/i });
		const footer = screen.getByRole("link", { name: /wspolniak/i });

		expect(deploy.getAttribute("href")).toBe(
			`https://deploy.workers.cloudflare.com/?url=${repoUrl}`,
		);
		expect(github.getAttribute("href")).toBe(repoUrl);
		expect(footer.getAttribute("href")).toBe(repoUrl);
		expect(screen.getByText("CrystalPlatforms/wspolniak")).toBeDefined();
	});

	it("renders 'how it works' section with 3 steps", () => {
		render(<LandingPage />);

		expect(screen.getByText("Jak to działa?")).toBeDefined();
		expect(screen.getByText("Wdróż instancję")).toBeDefined();
		expect(screen.getByText("Skonfiguruj rodzinę")).toBeDefined();
		expect(screen.getByText("Zaproś bliskich")).toBeDefined();
	});

	it("renders features section", () => {
		render(<LandingPage />);

		expect(screen.getByText("Dlaczego Wspólniak?")).toBeDefined();
		expect(screen.getByText("Pełna prywatność")).toBeDefined();
		expect(screen.getByText("Dla całej rodziny")).toBeDefined();
	});

	it("displays AGPL-3.0-or-later license in footer", () => {
		render(<LandingPage />);

		expect(screen.getByText(/AGPL-3\.0/i)).toBeDefined();
	});
});
