// SPDX-License-Identifier: AGPL-3.0-or-later
import { useCallback, useState } from "react";

/**
 * Wspólny flag „odrzucone" dla bannerów (instalacja, iOS, push): odczyt z
 * localStorage przy inicjalizacji, zapis przy dismiss(). SSR-safe — bez okna
 * nigdy nie odrzucony i nie pisze do pamięci.
 */
export function useDismissable(key: string): { dismissed: boolean; dismiss: () => void } {
	const [dismissed, setDismissed] = useState(
		() => typeof window !== "undefined" && localStorage.getItem(key) === "true",
	);

	const dismiss = useCallback(() => {
		if (typeof window !== "undefined") localStorage.setItem(key, "true");
		setDismissed(true);
	}, [key]);

	return { dismissed, dismiss };
}
