// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconBookmark } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { bookmarkKeys, fetchBookmarks, removeBookmark, saveBookmark } from "@/api/bookmarks";
import { cn } from "@/lib/utils";

interface BookmarkButtonProps {
	postId: string;
}

/** Kolor ikony zakładki (kontur + wypełnienie) gdy post jest zapisany — żółty. */
const BOOKMARK_SAVED_COLOR = "#fcc740";

/** Animacja „pop" (styles.css) trwa 300 ms — klasa znika chwilę po jej końcu. */
const POP_MS = 320;

/**
 * Przycisk zapisu posta do Biblioteki. Stan zapisu pochodzi ze współdzielonego
 * zapytania o Bibliotekę (ten sam klucz co lista w Bibliotece); klik przełącza
 * POST/DELETE i odświeża cache.
 */
export function BookmarkButton({ postId }: BookmarkButtonProps) {
	const queryClient = useQueryClient();
	const { data } = useQuery({ queryKey: bookmarkKeys.list(), queryFn: fetchBookmarks });

	const mutation = useMutation({
		mutationFn: (next: boolean) => (next ? saveBookmark(postId) : removeBookmark(postId)),
		onError: (_error, next) => {
			toast.error(
				next
					? "Nie udało się zapisać posta do Biblioteki"
					: "Nie udało się usunąć posta z Biblioteki",
			);
		},
		onSettled: async () => {
			// Mutacja zostaje pending aż do końca refetchu — ikona pokazuje stan z kliku
			// nieprzerwanie, aż w cache pojawi się odpowiedź serwera (#126, #127).
			await queryClient.invalidateQueries({ queryKey: bookmarkKeys.all });
		},
	});

	// Optymistycznie: stan z kliku (#126), zanim API i refetch potwierdzą.
	const saved = mutation.isPending
		? (mutation.variables ?? false)
		: (data?.data.some((post) => post.id === postId) ?? false);
	const [popping, setPopping] = useState(false);
	const popTimerRef = useRef<number | null>(null);

	useEffect(
		() => () => {
			if (popTimerRef.current !== null) window.clearTimeout(popTimerRef.current);
		},
		[],
	);

	function handleClick() {
		// Subtelna animacja „pop" przy przełączeniu stanu (#125).
		setPopping(true);
		if (popTimerRef.current !== null) window.clearTimeout(popTimerRef.current);
		popTimerRef.current = window.setTimeout(() => {
			popTimerRef.current = null;
			setPopping(false);
		}, POP_MS);
		mutation.mutate(!saved);
	}

	return (
		<button
			type="button"
			onClick={handleClick}
			aria-pressed={saved}
			aria-label={saved ? "Usuń z Biblioteki" : "Zapisz do Biblioteki"}
			title={saved ? "Usuń z Biblioteki" : "Zapisz do Biblioteki"}
			style={saved ? { color: BOOKMARK_SAVED_COLOR } : undefined}
			className="grid size-12 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground sm:size-16"
		>
			<IconBookmark
				className={cn("size-6 transition-colors duration-200 sm:size-8", popping && "bookmark-pop")}
				fill={saved ? "currentColor" : "none"}
				aria-hidden="true"
			/>
		</button>
	);
}
