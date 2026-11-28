// SPDX-License-Identifier: AGPL-3.0-or-later
import { useCallback, useEffect, useRef, useState } from "react";

const RESET_MS = 2000;

export interface UseCopiedResult {
	copied: boolean;
	/** Zapisuje tekst w schowku i na 2 s ustawia `copied`; brak dostępu do schowka zostawia `false`. */
	copy: (text: string) => Promise<void>;
	reset: () => void;
}

export function useCopied(): UseCopiedResult {
	const [copied, setCopied] = useState(false);
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

	const clearTimer = useCallback(() => {
		if (timer.current !== null) clearTimeout(timer.current);
		timer.current = null;
	}, []);

	const reset = useCallback(() => {
		clearTimer();
		setCopied(false);
	}, [clearTimer]);

	const copy = useCallback(
		async (text: string) => {
			try {
				await navigator.clipboard.writeText(text);
			} catch {
				return;
			}
			clearTimer();
			setCopied(true);
			timer.current = setTimeout(() => {
				timer.current = null;
				setCopied(false);
			}, RESET_MS);
		},
		[clearTimer],
	);

	useEffect(() => clearTimer, [clearTimer]);

	return { copied, copy, reset };
}
