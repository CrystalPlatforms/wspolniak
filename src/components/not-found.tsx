// SPDX-License-Identifier: AGPL-3.0-or-later

import { IconArrowLeft, IconFileUnknown, IconHome, IconSearch } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import type React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function NotFound({ children }: { children?: React.ReactNode }) {
	return (
		<div className="min-h-[60vh] flex items-center justify-center p-4">
			<Card className="w-full max-w-md">
				<CardContent className="pt-6">
					<div className="flex flex-col items-center text-center space-y-6">
						<div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted">
							<IconFileUnknown className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
						</div>

						<div className="space-y-2">
							<h1 className="text-2xl font-semibold tracking-tight">Nie znaleziono strony</h1>
							<div className="text-muted-foreground">
								{children || <p>Ta strona nie istnieje albo została przeniesiona.</p>}
							</div>
						</div>

						<div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
							<Button
								variant="default"
								onClick={() => window.history.back()}
								className="flex items-center gap-2"
							>
								<IconArrowLeft className="h-4 w-4" aria-hidden="true" />
								Wstecz
							</Button>
							<Button variant="outline" asChild>
								<Link to="/" className="flex items-center gap-2">
									<IconHome className="h-4 w-4" aria-hidden="true" />
									Strona główna
								</Link>
							</Button>
						</div>

						<div className="pt-4 border-t w-full">
							<div className="flex items-center gap-2 text-sm text-muted-foreground justify-center">
								<IconSearch className="h-4 w-4" aria-hidden="true" />
								<span>Możesz sprawdzić adres albo poszukać tej strony w wyszukiwarce.</span>
							</div>
						</div>
					</div>
				</CardContent>
			</Card>
		</div>
	);
}
