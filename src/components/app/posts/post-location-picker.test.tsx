// SPDX-License-Identifier: AGPL-3.0-or-later
// Założenia kontraktu PostLocationPicker (#242, spisane przed testami):
// - Leaflet to granica systemowa (jsdom nie renderuje map) — mockujemy moduł;
//   test steruje pickerem przez zarejestrowany handler map.on("click");
// - klik na mapie → onChange ze współrzędnymi kliknięcia (pinezka jedna, drugi
//   klik ją PRZESUWA przez setLatLng);
// - "Moja pozycja": zgoda → pinezka na pozycji GPS; ODMOWA → komunikat
//   role=alert, po czym ręczne pinowanie NADAL działa (brak error-wall);
// - mapa montuje się RAZ; pinezka = odbicie `value` (edycja startuje z pinezką,
//   wyczyszczenie value przez rodzica ją zdejmuje), onChange czytany przez ref.
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";

const { leafletMock, mapInstance, markerInstance } = vi.hoisted(() => {
	const map = {
		setView: vi.fn(() => map),
		on: vi.fn(),
		remove: vi.fn(),
		removeLayer: vi.fn(),
		attributionControl: { setPrefix: vi.fn() },
	};
	// Pozycja pinezki: L.marker(latlng) i setLatLng zapisują, getLatLng oddaje — jak prawdziwy L.Marker.
	let position = { lat: 0, lng: 0 };
	const setPosition = (latlng: [number, number]) => {
		position = { lat: latlng[0] ?? 0, lng: latlng[1] ?? 0 };
	};
	const marker = {
		addTo: vi.fn(() => marker),
		setLatLng: vi.fn(setPosition),
		getLatLng: vi.fn(() => position),
	};
	const tileLayer = { addTo: vi.fn(() => tileLayer) };
	const leafletMock = {
		map: vi.fn(() => map),
		tileLayer: vi.fn(() => tileLayer),
		marker: vi.fn((latlng: [number, number]) => {
			setPosition(latlng);
			return marker;
		}),
		divIcon: vi.fn(() => ({})),
	};
	return { leafletMock, mapInstance: map, markerInstance: marker };
});

vi.mock("leaflet", () => ({ default: leafletMock }));

import PostLocationPicker from "./post-location-picker";

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	delete (navigator as { geolocation?: unknown }).geolocation;
});

/** Ostatni zarejestrowany handler kliknięcia mapy. */
function mapClickHandler(): (event: { latlng: { lat: number; lng: number } }) => void {
	const calls = (mapInstance.on.mock.calls ?? []) as [string, unknown][];
	const click = [...calls].reverse().find(([event]) => event === "click");
	if (!click) throw new Error("map.on('click') not registered");
	return click[1] as (event: { latlng: { lat: number; lng: number } }) => void;
}

describe("PostLocationPicker", () => {
	it("klik na mapie ustawia współrzędne w formularzu (onChange)", () => {
		const onChange = vi.fn();
		render(<PostLocationPicker value={null} onChange={onChange} />);

		act(() => {
			mapClickHandler()({ latlng: { lat: 50.06, lng: 19.94 } });
		});

		expect(onChange).toHaveBeenCalledWith({ lat: 50.06, lng: 19.94 });
	});

	it("drugi klik przesuwa JEDNĄ pinezkę (setLatLng, nie nowy marker)", () => {
		const onChange = vi.fn();
		render(<PostLocationPicker value={null} onChange={onChange} />);

		act(() => {
			mapClickHandler()({ latlng: { lat: 50.06, lng: 19.94 } });
			mapClickHandler()({ latlng: { lat: 51.0, lng: 20.0 } });
		});

		expect(markerInstance.addTo).toHaveBeenCalledTimes(1);
		expect(markerInstance.setLatLng).toHaveBeenCalledWith([51.0, 20.0]);
	});

	it("przycisk GPS wypełnia pozycję z Geolocation API", async () => {
		const onChange = vi.fn();
		const user = userEvent.setup();
		(navigator as { geolocation?: unknown }).geolocation = {
			getCurrentPosition: (
				success: (position: { coords: { latitude: number; longitude: number } }) => void,
			) => {
				success({ coords: { latitude: 54.4, longitude: 18.6 } });
			},
		};

		render(<PostLocationPicker value={null} onChange={onChange} />);
		await user.click(screen.getByRole("button", { name: /moja pozycja/i }));

		await waitFor(() => {
			expect(onChange).toHaveBeenCalledWith({ lat: 54.4, lng: 18.6 });
		});
	});

	it("odmowa GPS = komunikat bez error-wall; ręczne pinowanie dalej działa", async () => {
		const onChange = vi.fn();
		const user = userEvent.setup();
		(navigator as { geolocation?: unknown }).geolocation = {
			getCurrentPosition: (_success: unknown, error: (err: unknown) => void) => {
				error(new Error("denied"));
			},
		};

		render(<PostLocationPicker value={null} onChange={onChange} />);
		await user.click(screen.getByRole("button", { name: /moja pozycja/i }));

		// komunikat (role=alert), nie ekran błędu
		const alert = await screen.findByRole("alert");
		expect(alert.textContent).toMatch(/wskaż miejsce na mapie/i);

		// a ręczne pinowanie nadal ustawia pinezkę
		act(() => {
			mapClickHandler()({ latlng: { lat: 49.0, lng: 20.0 } });
		});
		expect(onChange).toHaveBeenCalledWith({ lat: 49.0, lng: 20.0 });
	});

	it("przy edycji (value startowe) mapa centruje się i stawia pinezkę raz", () => {
		render(<PostLocationPicker value={{ lat: 52.0, lng: 19.0 }} onChange={vi.fn()} />);

		expect(mapInstance.setView).toHaveBeenCalledWith([52.0, 19.0], 15);
		expect(markerInstance.addTo).toHaveBeenCalledTimes(1);
	});

	it("pokazuje współrzędne pinezki po ustawieniu (przez stan rodzica)", () => {
		function Parent() {
			const [value, setValue] = useState<{ lat: number; lng: number } | null>(null);
			return <PostLocationPicker value={value} onChange={setValue} />;
		}
		render(<Parent />);

		act(() => {
			mapClickHandler()({ latlng: { lat: 50.12345, lng: 19.98765 } });
		});

		expect(screen.getByText("50.12345, 19.98765")).toBeDefined();
	});

	it("wyczyszczenie value przez rodzica zdejmuje pinezkę, a nowa value stawia ją z powrotem", () => {
		const { rerender } = render(
			<PostLocationPicker value={{ lat: 52.0, lng: 19.0 }} onChange={vi.fn()} />,
		);
		expect(markerInstance.addTo).toHaveBeenCalledTimes(1);

		rerender(<PostLocationPicker value={null} onChange={vi.fn()} />);
		expect(mapInstance.removeLayer).toHaveBeenCalledWith(markerInstance);

		rerender(<PostLocationPicker value={{ lat: 50.0, lng: 20.0 }} onChange={vi.fn()} />);
		expect(markerInstance.addTo).toHaveBeenCalledTimes(2);
		expect(screen.getByText("50.00000, 20.00000")).toBeDefined();
	});

	it("zmiana value przesuwa pinezkę; ten sam punkt w nowym obiekcie nie rusza mapy", () => {
		const { rerender } = render(
			<PostLocationPicker value={{ lat: 52.0, lng: 19.0 }} onChange={vi.fn()} />,
		);
		markerInstance.setLatLng.mockClear();
		markerInstance.addTo.mockClear();

		// Rodzic tworzy nowy obiekt value przy każdym renderze (np. wpisywanie etykiety).
		rerender(<PostLocationPicker value={{ lat: 52.0, lng: 19.0 }} onChange={vi.fn()} />);
		expect(markerInstance.setLatLng).not.toHaveBeenCalled();
		expect(markerInstance.addTo).not.toHaveBeenCalled();

		rerender(<PostLocationPicker value={{ lat: 52.5, lng: 19.5 }} onChange={vi.fn()} />);
		expect(markerInstance.setLatLng).toHaveBeenCalledWith([52.5, 19.5]);
		expect(markerInstance.addTo).not.toHaveBeenCalled();
	});
});
