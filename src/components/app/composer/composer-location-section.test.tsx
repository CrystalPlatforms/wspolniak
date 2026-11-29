// SPDX-License-Identifier: AGPL-3.0-or-later
// Założenia kontraktu ComposerLocationDialog (#242, reviza usera: dialog zamiast sekcji):
// - Leaflet to granica systemowa — mockujemy moduł, test steruje pinezką przez
//   przechwycony onChange pickera (wzorzec dialogu sekcji kompozytora);
// - bez pinezki "Zapisz lokalizację" jest zablokowany — także po wpisaniu nazwy
//   (nazwa nie fabrykuje pinezki 0,0);
// - pinezka + nazwa -> onSave({lat, lng, label}); nazwa jest wymagana;
// - "Anuluj" domyka bez zapisu; etykieta ma twardy limit 200 znaków.
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const { pickerOnChange } = vi.hoisted(() => ({
	pickerOnChange: {
		current: null as ((value: { lat: number; lng: number } | null) => void) | null,
	},
}));

vi.mock("@/components/app/posts/post-location-picker", () => ({
	default: ({
		value,
		onChange,
	}: {
		value: { lat: number; lng: number } | null;
		onChange: (value: { lat: number; lng: number } | null) => void;
	}) => {
		pickerOnChange.current = onChange;
		return (
			<button
				type="button"
				data-testid="location-picker-mock"
				onClick={() => onChange?.({ lat: 50.5, lng: 20.25 })}
			>
				{value ? `${value.lat},${value.lng}` : "brak-pinezki"}
			</button>
		);
	},
}));

import {
	ComposerLocationDialog,
	type LocationDraft,
	locationDraftError,
	resolveLocationDraft,
} from "./composer-location-section";

afterEach(() => {
	cleanup();
	pickerOnChange.current = null;
});

function renderOpen(value: LocationDraft | null = null) {
	const onOpenChange = vi.fn();
	const onSave = vi.fn();
	render(<ComposerLocationDialog open onOpenChange={onOpenChange} value={value} onSave={onSave} />);
	return { onOpenChange, onSave };
}

async function placePin() {
	const mock = await screen.findByTestId("location-picker-mock");
	// symulowany klik na mapie mockowanego pickera
	await userEvent.setup().click(mock);
}

describe("ComposerLocationDialog", () => {
	it("świeży dialog: picker mock + etykieta bez pinezki, zapis zablokowany", async () => {
		renderOpen();
		expect(await screen.findByTestId("location-picker-mock")).toBeDefined();
		expect(
			(screen.getByRole("button", { name: /zapisz lokalizację/i }) as HTMLButtonElement).disabled,
		).toBe(true);
	});

	it("pinezka + etykieta -> onSave z pełnym szkicem i domknięcie", async () => {
		const user = userEvent.setup();
		const { onSave, onOpenChange } = renderOpen();
		await placePin();
		await user.type(await screen.findByLabelText(/nazwa/i), "Domek babci");
		await user.click(screen.getByRole("button", { name: /zapisz lokalizację/i }));

		expect(onSave).toHaveBeenCalledWith({ lat: 50.5, lng: 20.25, label: "Domek babci" });
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	it("edycja istniejącego szkicu: picker dostaje zapisane współrzędne", async () => {
		renderOpen({ lat: 52.0, lng: 19.0, label: "Stare" });
		const mock = await screen.findByTestId("location-picker-mock");
		expect(mock.textContent).toBe("52,19");
	});

	it("Anuluj: domyka bez zapisu", async () => {
		const user = userEvent.setup();
		const { onSave, onOpenChange } = renderOpen();
		await placePin();
		await user.click(await screen.findByRole("button", { name: /anuluj/i }));

		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect(onSave).not.toHaveBeenCalled();
	});

	it("wpisanie nazwy bez pinezki nie odblokowuje zapisu (brak pinezki 0,0)", async () => {
		const user = userEvent.setup();
		renderOpen();

		await user.type(await screen.findByLabelText(/nazwa/i), "Domek babci");

		expect(
			(screen.getByRole("button", { name: /zapisz lokalizację/i }) as HTMLButtonElement).disabled,
		).toBe(true);
	});

	it("zapis bez nazwy → komunikat z jedynej reguły, dialog zostaje otwarty", async () => {
		const user = userEvent.setup();
		const { onSave } = renderOpen();
		await placePin();
		await user.click(screen.getByRole("button", { name: /zapisz lokalizację/i }));

		expect(await screen.findByRole("alert").then((el) => el.textContent)).toBe(
			"Podaj nazwę miejsca",
		);
		expect(onSave).not.toHaveBeenCalled();
	});

	it("etykieta ma twardy limit 200 znaków", async () => {
		renderOpen();
		const label = (await screen.findByLabelText(/nazwa/i)) as HTMLInputElement;
		expect(label.maxLength).toBe(200);
	});
});

describe("locationDraftError", () => {
	it("null dla poprawnej lokalizacji", () => {
		expect(locationDraftError({ lat: 50, lng: 20, label: "Domek" })).toBeNull();
	});

	it("komunikat dla lat poza zakresem", () => {
		expect(locationDraftError({ lat: 95, lng: 20, label: "" })).toMatch(/szerokość/i);
	});

	it("komunikat dla etykiety >200 znaków", () => {
		expect(locationDraftError({ lat: 50, lng: 20, label: "x".repeat(201) })).toMatch(/200/i);
	});

	it("(0, 0) to brak pinezki — komunikat każe wskazać miejsce albo usunąć lokalizację", () => {
		expect(locationDraftError({ lat: 0, lng: 0, label: "Gdzieś" })).toBe(
			"Wskaż miejsce na mapie albo usuń lokalizację z posta",
		);
	});

	it("poprawne współrzędne bez nazwy → nazwa jest wymagana", () => {
		expect(locationDraftError({ lat: 50, lng: 20, label: "   " })).toBe("Podaj nazwę miejsca");
	});
});

describe("resolveLocationDraft", () => {
	it("bez szkicu brak lokalizacji i brak błędu", () => {
		expect(resolveLocationDraft(null)).toEqual({ location: null, error: null });
	});

	it("poprawny szkic → payload z obciętą nazwą", () => {
		expect(resolveLocationDraft({ lat: 50, lng: 20, label: "  Domek  " })).toEqual({
			location: { lat: 50, lng: 20, label: "Domek" },
			error: null,
		});
	});

	it("niepoprawny szkic → komunikat zamiast lokalizacji", () => {
		expect(resolveLocationDraft({ lat: 0, lng: 0, label: "Domek" })).toEqual({
			location: null,
			error: "Wskaż miejsce na mapie albo usuń lokalizację z posta",
		});
	});
});

// #249: pole nazwy w dialogu lokalizacji musi miec styl aktywnego pola jak
// w komentarzach (ring-2 ring-ring + offset tla), nie stary styl Shadcn.
describe("ComposerLocationDialog — styl aktywnego pola (#249)", () => {
	it("pole nazwy ma focus-visible:ring-2 ring-ring z offsetem tła", async () => {
		renderOpen();

		const label = (await screen.findByLabelText("Nazwa")) as HTMLInputElement;
		expect(label.className).toContain("focus-visible:ring-2");
		expect(label.className).toMatch(/focus-visible:ring-ring(?![/\w-])/);
		expect(label.className).toContain("ring-offset-background");
		expect(label.className).toContain("focus-visible:ring-offset-2");
		expect(label.className).not.toContain("ring-[3px]");
	});
});
