// SPDX-License-Identifier: AGPL-3.0-or-later

import {
	IconAlertTriangle,
	IconArrowLeft,
	IconBug,
	IconChevronDown,
	IconHome,
	IconRefresh,
} from "@tabler/icons-react";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { Link, rootRouteId, useMatch, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

export function DefaultCatchBoundary({ error }: ErrorComponentProps) {
	const router = useRouter();
	const isRoot = useMatch({
		strict: false,
		select: (state) => state.id === rootRouteId,
	});
	const [showDetails, setShowDetails] = useState(false);

	// biome-ignore lint/suspicious/noConsole: surface route errors for debugging
	console.error(error);

	// ErrorComponentProps nie gwarantuje instancji Error — zawężamy zamiast czytać pola na ślepo.
	const errorInstance = error instanceof Error ? error : undefined;
	const errorMessage = errorInstance?.message ?? "Wystąpił nieoczekiwany błąd";
	const errorStack = errorInstance?.stack ?? "";

	return (
		<div className="min-h-[60vh] flex items-center justify-center p-4">
			<Card className="w-full max-w-2xl">
				<CardHeader>
					<div className="flex items-center space-x-2">
						<div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10">
							<IconAlertTriangle className="h-5 w-5 text-destructive" aria-hidden="true" />
						</div>
						<div>
							<CardTitle className="text-xl">Coś poszło nie tak</CardTitle>
							<p className="text-sm text-muted-foreground">
								Wystąpił nieoczekiwany błąd. Spróbuj jeszcze raz.
							</p>
						</div>
					</div>
				</CardHeader>

				<CardContent className="space-y-6">
					<Alert variant="destructive">
						<IconAlertTriangle className="h-4 w-4" aria-hidden="true" />
						<AlertDescription className="font-medium">{errorMessage}</AlertDescription>
					</Alert>

					<div className="flex flex-col sm:flex-row gap-3">
						<Button onClick={() => router.invalidate()} className="flex items-center gap-2">
							<IconRefresh className="h-4 w-4" aria-hidden="true" />
							Spróbuj ponownie
						</Button>

						{isRoot ? (
							<Button variant="outline" asChild>
								<Link to="/" className="flex items-center gap-2">
									<IconHome className="h-4 w-4" aria-hidden="true" />
									Strona główna
								</Link>
							</Button>
						) : (
							<Button
								variant="outline"
								onClick={() => window.history.back()}
								className="flex items-center gap-2"
							>
								<IconArrowLeft className="h-4 w-4" aria-hidden="true" />
								Wstecz
							</Button>
						)}
					</div>

					{errorStack.length > 0 && (
						<Collapsible open={showDetails} onOpenChange={setShowDetails}>
							<CollapsibleTrigger asChild>
								<Button
									variant="ghost"
									size="sm"
									className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
								>
									<IconBug className="h-4 w-4" aria-hidden="true" />
									Szczegóły techniczne
									<IconChevronDown
										className={`h-4 w-4 transition-transform duration-200 ${showDetails ? "rotate-180" : ""}`}
										aria-hidden="true"
									/>
								</Button>
							</CollapsibleTrigger>
							<CollapsibleContent className="space-y-2">
								<div className="rounded-lg bg-muted p-4">
									<h4 className="text-sm font-medium mb-2">Stos wywołań:</h4>
									<pre className="text-xs text-muted-foreground whitespace-pre-wrap break-words max-h-40 overflow-y-auto">
										{errorStack}
									</pre>
								</div>
							</CollapsibleContent>
						</Collapsible>
					)}

					<div className="border-t pt-4 text-sm text-muted-foreground">
						Jeśli błąd się powtarza, zgłoś go administratorowi.
					</div>
				</CardContent>
			</Card>
		</div>
	);
}
