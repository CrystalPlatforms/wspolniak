// SPDX-License-Identifier: AGPL-3.0-or-later

import { useEffect, useState } from "react";
import { PostCardSkeleton } from "@/components/app/shared/post-card-skeleton";
import "./boot-splash.css";

/**
 * Rewizja choreografii bootu (SPLASH_MIN_MS = 0, BOOT_SLIDE_MS = 0 — zero
 * sztucznych czekań) zwinęła timery: oba sygnały poniżej to „false przy
 * pierwszym renderze, true po pierwszym efekcie". Initializer jest celowo
 * stały (`false`), nie odczytuje stanu zewnętrznego — klasa zależna od hooka
 * musi się zgadzać z SSR HTML przy hydratacji (react-dom warning).
 */
export function useBootReveal(): boolean {
	const [ready, setReady] = useState(false);
	useEffect(() => {
		setReady(true);
	}, []);
	return ready;
}

export function useBootSettled(): boolean {
	const [settled, setSettled] = useState(false);
	useEffect(() => {
		setSettled(true);
	}, []);
	return settled;
}

/**
 * Statyczna treść splasha — wydzielona dla testów i czytelności: nagłówek
 * „Witaj <name>" (jak w feedzie, ten sam styl h1) i karty PostCardSkeleton
 * na tle aplikacji (var --background), bez tytułu apki i bez loadera.
 * Widoczna od pierwszego paintu SSR — imię pochodzi z sesji SSR (layout /app).
 * BootSplash renderuje ją dopóki żyje; żyje jeden render — znika w pierwszym
 * efekcie, więc testy widzą markup przez BootSplashContent.
 */
export function BootSplashContent({ name }: { name?: string }) {
	return (
		<div className="boot-splash">
			<div className="boot-splash-skeleton">
				{name ? <h1 className="text-2xl font-bold text-foreground">Witaj {name}</h1> : null}
				<PostCardSkeleton />
				<PostCardSkeleton />
				<PostCardSkeleton />
			</div>
		</div>
	);
}

/** Splash z powitaniem — montowany w layout /app (sesja SSR zna imię usera). */
export function BootSplash({ name }: { name?: string }) {
	const hidden = useBootReveal();
	if (hidden) return null;
	return <BootSplashContent name={name} />;
}
