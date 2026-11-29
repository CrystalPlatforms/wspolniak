// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconBrandYoutube } from "@tabler/icons-react";
import type { YoutubeConnectionStatus } from "@/api/admin";
import { youtubeOAuthStartUrl } from "@/api/video";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";

interface YoutubeConnectionProps {
	/** Current connection status; undefined while loading. */
	connection: YoutubeConnectionStatus | undefined;
	isDisconnecting: boolean;
	onDisconnect: () => void;
	/** One-shot feedback from the OAuth redirect (?youtube=…). */
	flash?: "connected" | "error" | null;
}

export function YoutubeConnection({
	connection,
	isDisconnecting,
	onDisconnect,
	flash,
}: YoutubeConnectionProps) {
	const connected = connection?.connected === true;

	return (
		<section className="rounded-lg border border-border bg-card p-4">
			<div className="mb-2 flex items-center gap-2">
				<IconBrandYoutube className="h-4 w-4 text-foreground" aria-hidden="true" />
				<h2 className="text-sm font-medium text-foreground">YouTube</h2>
			</div>

			{flash === "connected" && (
				<Alert variant="default" className="mb-2">
					Połączono z YouTube.
				</Alert>
			)}
			{flash === "error" && (
				<Alert variant="destructive" className="mb-2">
					Nie udało się połączyć z YouTube.
				</Alert>
			)}

			{connected ? (
				<div className="flex items-center justify-between gap-2">
					<p className="text-sm text-foreground">
						Połączono z <strong>{connection?.channelTitle}</strong>
					</p>
					<Button
						size="sm"
						variant="outline"
						onClick={onDisconnect}
						disabled={isDisconnecting}
						aria-label="Rozłącz"
					>
						{isDisconnecting ? (
							<>
								<Loader loading={isDisconnecting} />
								<span>Rozłączam…</span>
							</>
						) : (
							<span>Rozłącz</span>
						)}
					</Button>
				</div>
			) : (
				<div className="flex items-center justify-between gap-2">
					<p className="text-sm text-muted-foreground">
						Brak połączenia — filmy wymagają kanału YouTube.
					</p>
					<Button size="sm" asChild>
						<a href={youtubeOAuthStartUrl()}>Połącz YouTube</a>
					</Button>
				</div>
			)}
		</section>
	);
}
