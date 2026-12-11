// SPDX-License-Identifier: AGPL-3.0-or-later
import { useEffect, useRef, useState } from "react";

/**
 * Minimalny czas widoczności szkieletu wyników wyszukiwania (ms) — #256:
 * szkielet i animacja wejścia mają być wyraźnie widoczne, nie migać.
 */
export const SEARCH_SKELETON_DELAY_MS = 5000;

/**
 * Trzyma szkielet widoczny minimum SEARCH_SKELETON_DELAY_MS od pojawienia się
 * `search` (i od każdej jego zmiany). Zwraca true (trzymaj szkielet), dopóki
 * czas trwa; czyste /search (undefined) nigdy nie trzyma.
 */
export function useSkeletonDelay(search: string | undefined): boolean {
	const [hold, setHold] = useState(false);
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		if (search === undefined) return;
		setHold(true);
		timer.current = setTimeout(() => {
			timer.current = null;
			setHold(false);
		}, SEARCH_SKELETON_DELAY_MS);
		return () => {
			if (timer.current !== null) clearTimeout(timer.current);
			timer.current = null;
		};
	}, [search]);

	return hold;
}
