// SPDX-License-Identifier: AGPL-3.0-or-later
import { IconDots, type TablerIcon } from "@tabler/icons-react";
import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/** Wiersz menu: duży touch target na telefonie, kompaktowy na desktopie. */
const ITEM_CLASS = "py-3 sm:py-1.5 text-base sm:text-sm";

interface ActionsMenuProps {
	/** Nazwa triggera dla czytników ekranu (np. „Opcje posta"). */
	label: string;
	children: ReactNode;
}

/** Menu „..." w rogu karty/komentarza: otwiera się nad triggerem, wyrównane do prawej. */
export function ActionsMenu({ label, children }: ActionsMenuProps) {
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button variant="ghost" size="icon" className="size-12 sm:size-16">
					<IconDots className="size-6 sm:size-8" aria-hidden="true" />
					<span className="sr-only">{label}</span>
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" side="top" className="min-w-48">
				{children}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

interface ActionsMenuItemProps extends ComponentProps<typeof DropdownMenuItem> {
	icon: TablerIcon;
}

export function ActionsMenuItem({
	icon: Icon,
	className,
	children,
	...props
}: ActionsMenuItemProps) {
	return (
		<DropdownMenuItem className={cn(ITEM_CLASS, className)} {...props}>
			<Icon aria-hidden="true" />
			{children}
		</DropdownMenuItem>
	);
}
