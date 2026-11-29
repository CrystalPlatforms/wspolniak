// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconMapPin } from "@tabler/icons-react";
import { lazy, Suspense, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { FIELD_CLASS } from "@/components/ui/field-styles";
import { postLocationSchema } from "@/db/posts/schema";

/** Szkic lokalizacji (etykieta trzymana razem ze współrzędnymi). */
export interface LocationDraft {
	lat: number;
	lng: number;
	label: string;
}

export interface ComposerLocationDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Zapisany szkic (z chipa); null = nowa lokalizacja (mapa czysta). */
	value: LocationDraft | null;
	onSave: (draft: LocationDraft) => void;
}

/**
 * Chunk Leaflet + kafle lecą dopiero po otwarciu dialogu (perf, #239).
 */
const PostLocationPicker = lazy(() => import("@/components/app/posts/post-location-picker"));

/**
 * Dialog lokalizacji (#242, reviza usera: zamiast rozwijanej sekcji): mapa
 * Leaflet + wymagana nazwa. Bez pinezki "Zapisz" jest zablokowany.
 * Edycja działa na kopii szkicu — "Anuluj" odrzuca, zapis waliduje
 * `locationDraftError` (nazwa + schemat wysyłki).
 */
export function ComposerLocationDialog({
	open,
	onOpenChange,
	value,
	onSave,
}: ComposerLocationDialogProps) {
	/** Pinezka osobno od nazwy — wpisanie nazwy bez pinezki nie może fabrykować współrzędnych (0, 0). */
	const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
	const [label, setLabel] = useState("");
	const [error, setError] = useState<string | null>(null);

	// Otwarcie = start od kopii zapisanego szkicu (albo czysta mapa, centrum PL).
	useEffect(() => {
		if (open) {
			setPin(value ? { lat: value.lat, lng: value.lng } : null);
			setLabel(value?.label ?? "");
			setError(null);
		}
	}, [open, value]);

	function handleSave() {
		if (!pin) return;
		const draft: LocationDraft = { lat: pin.lat, lng: pin.lng, label };
		const draftError = locationDraftError(draft);
		if (draftError) {
			setError(draftError);
			return;
		}
		onSave({ lat: draft.lat, lng: draft.lng, label: draft.label.trim() });
		onOpenChange(false);
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Lokalizacja</DialogTitle>
				</DialogHeader>
				<div className="flex flex-col gap-2">
					<Suspense
						fallback={
							<div className="flex h-64 items-center justify-center rounded-md border border-input text-sm text-muted-foreground">
								Ładowanie mapy…
							</div>
						}
					>
						<PostLocationPicker value={pin} onChange={setPin} />
					</Suspense>
					<div>
						<label
							htmlFor="composer-location-label"
							className="text-xs font-medium text-muted-foreground"
						>
							Nazwa
						</label>
						<input
							id="composer-location-label"
							value={label}
							onChange={(e) => setLabel(e.target.value)}
							maxLength={200}
							placeholder="np. Domek babci"
							className={`${FIELD_CLASS} mt-1 px-2 py-1.5 text-sm`}
						/>
					</div>
					{error ? (
						<p role="alert" className="text-xs text-destructive">
							{error}
						</p>
					) : null}
				</div>
				<DialogFooter>
					<Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
						Anuluj
					</Button>
					<Button type="button" onClick={handleSave} disabled={!pin}>
						<IconMapPin className="size-4" aria-hidden="true" />
						Zapisz lokalizację
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

/** Payload lokalizacji do wysyłki — zawsze z nazwą (jedyna reguła poniżej tego wymaga). */
export interface ResolvedLocation {
	lat: number;
	lng: number;
	label: string;
}

/**
 * Jedyna reguła szkicu lokalizacji — dla dialogu przy zapisie i dla wysyłki
 * obu formularzy: nazwa wymagana, brak pinezki (0, 0) to błąd zamiast cichego
 * usunięcia, reszta z schematu wysyłki (zakresy geo + limit etykiety).
 * null = szkic poprawny.
 */
export function locationDraftError(draft: LocationDraft): string | null {
	const label = draft.label.trim();
	if (draft.lat === 0 && draft.lng === 0) {
		return "Wskaż miejsce na mapie albo usuń lokalizację z posta";
	}
	// Zakresy geo i limit nazwy — z schematu; pusta nazwa osobno (Zod dałby angielski komunikat).
	const parsed = postLocationSchema.safeParse({
		lat: draft.lat,
		lng: draft.lng,
		...(label ? { label } : {}),
	});
	if (!parsed.success) {
		return parsed.error.issues[0]?.message ?? "Sprawdź lokalizację przed publikacją";
	}
	return label ? null : "Podaj nazwę miejsca";
}

/** Szkic do payloadu wysyłki: null bez szkicu, `error` zamiast lokalizacji gdy nie przechodzi reguły. */
export function resolveLocationDraft(draft: LocationDraft | null): {
	location: ResolvedLocation | null;
	error: string | null;
} {
	if (!draft) return { location: null, error: null };
	const error = locationDraftError(draft);
	if (error) return { location: null, error };
	return { location: { lat: draft.lat, lng: draft.lng, label: draft.label.trim() }, error: null };
}
