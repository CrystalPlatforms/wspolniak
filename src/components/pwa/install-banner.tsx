// SPDX-License-Identifier: AGPL-3.0-or-later
import { IconDownload } from "@tabler/icons-react";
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

interface InstallBannerProps {
	canInstall: boolean;
	promptInstall: () => void;
}

export function InstallBanner({ canInstall, promptInstall }: InstallBannerProps) {
	const { dismissed, dismiss } = useDismissable("install-banner-dismissed");

	if (!canInstall || dismissed) return null;

	function handleInstall() {
		promptInstall();
		dismiss();
	}

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) dismiss();
			}}
		>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Zainstaluj aplikację Wspólniak</DialogTitle>
					<DialogDescription>
						Dodaj Wspólniak do ekranu głównego, aby mieć szybki dostęp do zdjęć rodzinnych.
					</DialogDescription>
				</DialogHeader>
				<p className="text-sm text-muted-foreground">Jeśli masz pytania, podejdź do Adama.</p>
				<DialogFooter>
					<Button variant="outline" onClick={dismiss}>
						Nie teraz
					</Button>
					<Button onClick={handleInstall}>
						<IconDownload className="mr-1 h-4 w-4" aria-hidden="true" />
						Instaluj
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
