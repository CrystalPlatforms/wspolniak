// SPDX-License-Identifier: AGPL-3.0-or-later
import { IconPlus, IconShare } from "@tabler/icons-react";
import { useDismissable } from "@/components/pwa/use-dismissable";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";

interface IOSInstallBannerProps {
	isIOSSafari: boolean;
	isStandalone: boolean;
}

export function IOSInstallBanner({ isIOSSafari, isStandalone }: IOSInstallBannerProps) {
	const { dismissed, dismiss } = useDismissable("ios-install-banner-dismissed");

	if (!isIOSSafari || isStandalone || dismissed) return null;

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) dismiss();
			}}
		>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Dodaj do ekranu głównego</DialogTitle>
					<DialogDescription>
						Aby zainstalować aplikację, naciśnij ikonę{" "}
						<IconShare className="inline-block h-4 w-4" aria-hidden="true" /> Udostępnij, a
						następnie wybierz <IconPlus className="inline-block h-4 w-4" aria-hidden="true" /> Dodaj
						do ekranu głównego.
					</DialogDescription>
				</DialogHeader>
				<p className="text-sm text-muted-foreground">Jeśli masz pytania, podejdź do Adama.</p>
				<DialogFooter>
					<Button onClick={dismiss}>OK, rozumiem</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
