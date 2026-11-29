// SPDX-License-Identifier: AGPL-3.0-or-later
import type { ComponentProps } from "react";
import { useRef } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Loader } from "@/components/ui/loader";
import { cn } from "@/lib/utils";

/** Przyciski w stopce dialogów: pełna szerokość na telefonie, naturalna na desktopie. */
const FOOTER_BUTTON_CLASS = "h-12 text-base sm:h-auto sm:text-sm flex-1 sm:flex-none";

export function DialogActionButton({ className, ...props }: ComponentProps<typeof Button>) {
	return <Button className={cn(FOOTER_BUTTON_CLASS, className)} {...props} />;
}

interface ConfirmDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	description?: string;
	/** Komunikat nieudanej próby (np. brak uprawnień) — nad przyciskami. */
	error?: string | null;
	confirmLabel: string;
	/** Tekst przycisku potwierdzenia, gdy trwa mutacja. */
	pendingLabel: string;
	pending: boolean;
	onConfirm: () => void;
}

/**
 * Dialog potwierdzenia czynności niszczącej (usunięcie posta, komentarza):
 * fokus trafia na przycisk potwierdzenia, „Anuluj" zamyka bez skutków.
 */
export function ConfirmDialog({
	open,
	onOpenChange,
	title,
	description,
	error,
	confirmLabel,
	pendingLabel,
	pending,
	onConfirm,
}: ConfirmDialogProps) {
	const confirmButtonRef = useRef<HTMLButtonElement>(null);

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				className="max-h-[90vh] overflow-y-auto"
				onOpenAutoFocus={(e) => {
					e.preventDefault();
					confirmButtonRef.current?.focus();
				}}
			>
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
					{description && <DialogDescription>{description}</DialogDescription>}
				</DialogHeader>
				{error && (
					<Alert variant="destructive">
						<AlertDescription>{error}</AlertDescription>
					</Alert>
				)}
				<DialogFooter className="gap-2 sm:gap-0">
					<DialogActionButton variant="outline" onClick={() => onOpenChange(false)}>
						Anuluj
					</DialogActionButton>
					<DialogActionButton
						ref={confirmButtonRef}
						variant="destructive"
						onClick={onConfirm}
						disabled={pending}
					>
						<Loader loading={pending} />
						{pending ? pendingLabel : confirmLabel}
					</DialogActionButton>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
