// SPDX-License-Identifier: AGPL-3.0-or-later
import { useQuery } from "@tanstack/react-query";
import { type CSSProperties, useEffect, useMemo, useRef } from "react";
import { fetchMembers, memberKeys } from "@/api/users";
import type { MemberOption } from "@/db/identity";

export type { MemberOption };

/**
 * Członkowie instancji — jedno pobranie na sesję (cache TanStack Query, bez
 * odświeżania), współdzielone przez dropdown komentarza i edytor opisu.
 * Błąd pobrania = pusta lista.
 */
export function useMembers(): MemberOption[] {
	const { data } = useQuery({
		queryKey: memberKeys.all,
		queryFn: () => fetchMembers(),
		staleTime: Infinity,
	});
	return data ?? [];
}

/** null = brak aktywnego mentionu → pusta lista. */
export function useMentionUsers(query: string | null): MemberOption[] {
	const members = useMembers();
	return useMemo(
		() =>
			query === null
				? []
				: members.filter((m) => m.name.toLowerCase().includes(query.toLowerCase())),
		[members, query],
	);
}

export interface MentionDropdownProps {
	/** Członkowie do pokazania — już przefiltrowani (bez zalogowanego usera). */
	users: MemberOption[];
	/** Indeks aktywnego (podświetlonego) wiersza — sterowany strzałkami. */
	activeIndex: number;
	onHover: (index: number) => void;
	onSelect: (user: MemberOption) => void;
	/** Klasy pozycjonowania listy — MentionInput: min/max szerokość przy karecie (#162). */
	positionClassName: string;
	/** Pozycja w px względem pola — liczy caller (clampDropdownPosition, #162). */
	style?: CSSProperties;
}

/**
 * Wspólna lista podpowiedzi @mention: awatar z inicjałem, imię, aktywny wiersz
 * sterowany strzałkami, klik/Enter wybiera. Aktywny wiersz trzymany w widoku
 * przewijaniem SAMEGO kontenera listy — nie scrollIntoView, bo ten przewija też
 * stronę/pole (bug #96).
 */
export function MentionDropdown({
	users,
	activeIndex,
	onHover,
	onSelect,
	positionClassName,
	style,
}: MentionDropdownProps) {
	const listRef = useRef<HTMLUListElement>(null);
	const activeItemRef = useRef<HTMLLIElement>(null);

	// biome-ignore lint/correctness/useExhaustiveDependencies: celowe deps — czytamy ref.current, nie wartości z closure
	useEffect(() => {
		const list = listRef.current;
		const item = activeItemRef.current;
		if (!list || !item) return;
		const listRect = list.getBoundingClientRect();
		const itemRect = item.getBoundingClientRect();
		if (itemRect.bottom > listRect.bottom) {
			list.scrollTop += itemRect.bottom - listRect.bottom;
		} else if (itemRect.top < listRect.top) {
			list.scrollTop -= listRect.top - itemRect.top;
		}
	}, [activeIndex, users]);

	return (
		<ul
			ref={listRef}
			aria-label="Wspomnij osobę"
			style={style}
			className={`absolute z-50 max-h-[200px] overflow-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md ${positionClassName}`}
		>
			{users.map((user, index) => (
				<li
					key={user.id}
					ref={index === activeIndex ? activeItemRef : undefined}
					data-active={index === activeIndex}
					onMouseDown={(event) => {
						event.preventDefault();
						onSelect(user);
					}}
					onMouseEnter={() => onHover(index)}
					className={`flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm ${
						index === activeIndex ? "bg-primary text-primary-foreground" : "text-foreground"
					}`}
				>
					<span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">
						{user.name.slice(0, 1).toUpperCase()}
					</span>
					<span>{user.name}</span>
				</li>
			))}
		</ul>
	);
}
