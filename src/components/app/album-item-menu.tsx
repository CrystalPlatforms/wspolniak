// SPDX-License-Identifier: AGPL-3.0-or-later
import { IconDotsVertical } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface AlbumItemMenuProps {
	/** Prawda, gdy ten element JEST okładką (ukryj „Ustaw jako okładkę"). */
	isCurrentCover: boolean;
	onSetCover: () => void;
	/** Wywoływane po kliknięciu „Usuń z albumu". */
	onRemove: () => void;
}
/**
 * Menu „⋯" pojedynczego zdjęcia w albumie (#173): „Ustaw jako okładkę" (nie dla
 * bieżącej okładki) + „Usuń z albumu". Prezentacyjne — mutacje i invalidacje
 * siedzą w rodzicu (AlbumView), menu woła callbacki.
 */
export function AlbumItemMenu({ isCurrentCover, onSetCover, onRemove }: AlbumItemMenuProps) {
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					variant="ghost"
					size="icon"
					className="size-7 rounded-full bg-background/80 hover:bg-background"
					aria-label="Opcje elementu"
				>
					<IconDotsVertical className="size-4" aria-hidden="true" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="min-w-44">
				{!isCurrentCover && (
					<DropdownMenuItem onSelect={onSetCover}>Ustaw jako okładkę</DropdownMenuItem>
				)}
				<DropdownMenuItem variant="destructive" onSelect={onRemove}>
					Usuń z albumu
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
