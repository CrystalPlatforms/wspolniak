// SPDX-License-Identifier: AGPL-3.0-or-later
import { IconCrosshair } from "@tabler/icons-react";
import L from "leaflet";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatCoordinates } from "@/components/app/posts/post-location";
import { Loader } from "@/components/ui/loader";
import "leaflet/dist/leaflet.css";

interface PostLocationPickerValue {
	lat: number;
	lng: number;
}

interface PostLocationPickerProps {
	/** Pinezka = lustrzane odbicie `value`: null = mapa bez pinezki. */
	value: PostLocationPickerValue | null;
	onChange: (value: PostLocationPickerValue | null) => void;
}

/** Start mapy: centrum Polski — odbiorcy to rodzina w PL (PRD #240). */
const POLAND_CENTER: [number, number] = [52.0, 19.5];
const DEFAULT_ZOOM = 5;
/** Zoom po "Użyj mojej lokalizacji" i przy pinezce z zapisanej lokalizacji — poziom ulicy. */
const GEO_ZOOM = 15;

/**
 * Map picker postów (#242): Leaflet + kafle OpenStreetMap, bez kluczy API.
 * Dwa sposoby ustawienia pinezki: klik na mapie albo przycisk GPS. Odmowa
 * dostępu do lokalizacji NIE jest error-wallem: komunikat znika, gdy user
 * pinuje ręcznie. Komponent jest lazy (chunk leaflet leci tylko gdy sekcja
 * lokalizacji jest otwarta).
 */
export default function PostLocationPicker({ value, onChange }: PostLocationPickerProps) {
	const containerRef = useRef<HTMLDivElement | null>(null);
	const mapRef = useRef<L.Map | null>(null);
	const markerRef = useRef<L.Marker | null>(null);
	const [geoError, setGeoError] = useState<string | null>(null);
	const [locating, setLocating] = useState(false);
	// Ref utrzymuje placeMarker stabilnym: mapa montuje się dokładnie raz, a zmieniający
	// się prop `onChange` (nowa funkcja co render rodzica) jest czytany przez ref.
	const onChangeRef = useRef(onChange);
	useEffect(() => {
		onChangeRef.current = onChange;
	}, [onChange]);

	const createMarker = useCallback((latlng: [number, number]) => {
		const map = mapRef.current;
		if (!map) return;
		markerRef.current = L.marker(latlng, {
			// divIcon z wbudowanym stylem — domyślny PNG Leafleta gubi się pod bundlerem.
			icon: L.divIcon({
				className: "",
				html: '<div style="width:18px;height:18px;border-radius:9999px;background:#dc2626;border:3px solid white;box-shadow:0 1px 4px rgba(0,0,0,0.4)"></div>',
				iconSize: [18, 18],
				iconAnchor: [9, 9],
			}),
		}).addTo(map);
	}, []);

	/** Klik/GPS ustawia albo przesuwa JEDNĄ pinezkę i zgłasza współrzędne rodzicowi. */
	const placeMarker = useCallback(
		(lat: number, lng: number) => {
			const latlng: [number, number] = [lat, lng];
			if (markerRef.current) markerRef.current.setLatLng(latlng);
			else createMarker(latlng);
			onChangeRef.current({ lat, lng });
			setGeoError(null);
		},
		[createMarker],
	);

	// Mapa powstaje raz; pozycja pinezki idzie za `value` (efekt niżej).
	useEffect(() => {
		const container = containerRef.current;
		if (!container) return;
		const map = L.map(container).setView(POLAND_CENTER, DEFAULT_ZOOM);
		// Prefix "Leaflet" (z flagą) znika — zostaje obowiązkowy (c) OpenStreetMap.
		map.attributionControl.setPrefix(false);
		L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
			attribution: '<a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
			maxZoom: 19,
		}).addTo(map);
		map.on("click", (event: L.LeafletMouseEvent) => {
			placeMarker(event.latlng.lat, event.latlng.lng);
		});
		// ref ustawiam PRZED efektem `value` z tego samego commitu (czyta mapRef).
		mapRef.current = map;
		return () => {
			map.remove();
			mapRef.current = null;
			markerRef.current = null;
		};
	}, [placeMarker]);

	// Pinezka = odbicie `value`: nowe współrzędne ją przesuwają, wyczyszczenie value
	// przez rodzica ją zdejmuje. Pierwsza pinezka z propsów (edycja posta) centruje mapę.
	useEffect(() => {
		const map = mapRef.current;
		if (!map) return;
		const marker = markerRef.current;
		if (!value) {
			if (marker) {
				map.removeLayer(marker);
				markerRef.current = null;
			}
			return;
		}
		const latlng: [number, number] = [value.lat, value.lng];
		if (marker) {
			const current = marker.getLatLng();
			if (current.lat !== value.lat || current.lng !== value.lng) marker.setLatLng(latlng);
			return;
		}
		createMarker(latlng);
		map.setView(latlng, GEO_ZOOM);
	}, [value, createMarker]);

	function useMyLocation() {
		if (!("geolocation" in navigator)) {
			setGeoError("Ta przeglądarka nie obsługuje lokalizacji. Wskaż miejsce na mapie.");
			return;
		}
		setLocating(true);
		setGeoError(null);
		navigator.geolocation.getCurrentPosition(
			(position) => {
				setLocating(false);
				const { latitude, longitude } = position.coords;
				mapRef.current?.setView([latitude, longitude], GEO_ZOOM);
				placeMarker(latitude, longitude);
			},
			() => {
				// Odmowa zgody / brak sygnału: user pinuje ręcznie, bez error-wall.
				setLocating(false);
				setGeoError("Nie udało się pobrać Twojej pozycji. Wskaż miejsce na mapie.");
			},
			{ timeout: 10_000 },
		);
	}

	return (
		<div data-post-location-picker className="space-y-2">
			<div className="flex items-center justify-between gap-2">
				<p className="text-xs font-medium text-muted-foreground">Wskaż miejsce na mapie</p>
				<button
					type="button"
					onClick={useMyLocation}
					disabled={locating}
					className="flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
				>
					{locating ? (
						<Loader size={1.5} />
					) : (
						<IconCrosshair className="size-3.5" aria-hidden="true" />
					)}
					{locating ? "Lokalizowanie…" : "Moja pozycja"}
				</button>
			</div>
			<div
				ref={containerRef}
				data-map-container
				className="h-64 w-full overflow-hidden rounded-md border border-input"
			/>
			{geoError ? (
				<p role="alert" className="text-xs text-destructive">
					{geoError}
				</p>
			) : null}
			{value ? (
				<p data-pin-coords className="text-xs tabular-nums text-muted-foreground">
					{formatCoordinates(value)}
				</p>
			) : null}
		</div>
	);
}
