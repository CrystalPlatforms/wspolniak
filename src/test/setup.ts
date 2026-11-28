// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Globalny setup testów Vitest.
 *
 * Vitest ładuje ten plik też dla testów w środowisku `node` (pglite — patrz
 * `@/test/db`), gdzie nie ma DOM: żadne stub nie może tam dotykać `window`,
 * `Element` ani `MouseEvent`, bo ich po prostu nie ma. Dlatego wszystkie stuby
 * jsdom siedzą w jednej funkcji wołanej wyłącznie, gdy `window` istnieje —
 * w node plik jest no-opem.
 */
if (typeof window !== "undefined") {
	installJsdomStubs();
}

function installJsdomStubs(): void {
	/**
	 * jsdom nie implementuje scrollowania (nie ma layoutu), więc `Element.prototype.scrollIntoView`
	 * w ogóle nie istnieje. Nie woła go już żaden nasz komponent — robią to biblioteki renderowane
	 * w testach (dnd-kit podczas przeciągania, Lexical/MDXEditor przy edycji), bo w jsdom każdy
	 * prostokąt elementu jest pusty. Stub no-op; pojedynczy test może nadpisać go własnym spy.
	 */
	if (typeof Element !== "undefined" && typeof Element.prototype.scrollIntoView !== "function") {
		Element.prototype.scrollIntoView = function scrollIntoView() {};
	}

	/**
	 * jsdom nie implementuje ResizeObserver (brak layoutu). Komponenty Radix mierzą
	 * elementy w layoucie — np. `Switch` mierzy swój thumb przez `@radix-ui/react-use-size`,
	 * a Dialog/Popover/Select mierzą trigger. Bez tego stuba rzucają `ReferenceError:
	 * ResizeObserver is not defined`. No-op: testy nie polegają na wymiarach (jsdom ich
	 * nie liczy), wystarczy że konstruktor i metody istnieją.
	 */
	if (typeof globalThis.ResizeObserver === "undefined") {
		class ResizeObserver {
			observe() {}
			unobserve() {}
			disconnect() {}
		}
		globalThis.ResizeObserver = ResizeObserver;
	}

	/**
	 * jsdom nie implementuje IntersectionObserver (brak layoutu). Lazy mount treści
	 * (#247 — useInView) tworzy observera w efekcie — bez stuba rzuca ReferenceError.
	 * Stub AUTO-ODSŁANIA (observe → callback z isIntersecting: true), bo w testach
	 * komponent renderuje się „widoczny od razu" — inaczej treści bramkowane
	 * widocznością nigdy by nie powstały. Testy, którym potrzebna jest kontrola
	 * nad widocznością (lazy #247), nadpisują global na manualnym stubie
	 * z `@/test/intersection-observer-stub` (installIntersectionObserverStub()).
	 */
	if (typeof globalThis.IntersectionObserver === "undefined") {
		class IntersectionObserverAutoReveal {
			callback: IntersectionObserverCallback;
			constructor(callback: IntersectionObserverCallback) {
				this.callback = callback;
			}
			observe(element: Element): void {
				this.callback(
					[
						{
							target: element,
							isIntersecting: true,
							intersectionRatio: 1,
							time: 0,
							boundingClientRect: element.getBoundingClientRect(),
							intersectionRect: element.getBoundingClientRect(),
							rootBounds: null,
						} as IntersectionObserverEntry,
					],
					this as unknown as IntersectionObserver,
				);
			}
			unobserve() {}
			disconnect() {}
		}
		globalThis.IntersectionObserver =
			IntersectionObserverAutoReveal as unknown as typeof IntersectionObserver;
	}

	/**
	 * jsdom nie implementuje globalnej klasy `PointerEvent`. `motion-dom` (gesty
	 * whileTap) syntetyzuje PointerEvent przy zdarzeniach klawiatury na przyciskach
	 * z gestami — bez stuba rzuca `ReferenceError: PointerEvent is not defined`
	 * (Reactions 3.0). Stub rozszerza MouseEvent — jak w przeglądarce, PointerEvent
	 * JEST MouseEvent (dnd-kit polega na tych polach). Uwaga (#167): dzięki
	 * wiernemu `button=0` Radix odraca dismiss dialogu na click — testy zamykające
	 * dialogi przez pointerdown muszą dosymulować także click (jak prawdziwy klik).
	 */
	if (typeof globalThis.PointerEvent === "undefined") {
		class PointerEventStub extends MouseEvent {
			pointerId: number;
			pointerType: string;
			isPrimary: boolean;
			constructor(
				type: string,
				params: MouseEventInit & {
					pointerId?: number;
					pointerType?: string;
					isPrimary?: boolean;
				} = {},
			) {
				super(type, params);
				this.pointerId = params.pointerId ?? 1;
				this.pointerType = params.pointerType ?? "mouse";
				this.isPrimary = params.isPrimary ?? true;
			}
		}
		globalThis.PointerEvent = PointerEventStub as unknown as typeof PointerEvent;
	}

	/**
	 * jsdom nie implementuje `document.elementFromPoint` (brak layoutu). Emoji picker
	 * używa go przy drag-picku (puszczenie palca nad emoji) — w testach „nic nie leży
	 * pod punktem", więc gest spada do zwykłego otwarcia pilli.
	 */
	if (typeof document !== "undefined" && typeof document.elementFromPoint !== "function") {
		document.elementFromPoint = () => null;
	}

	/**
	 * jsdom nie implementuje `window.matchMedia` (brak layoutu / media queries). Wołają
	 * je ThemeProvider, EmojiReactionPicker i detekcja PWA (`isStandalone`). Domyślnie
	 * `matches: true`; pojedynczy test może nadpisać `window.matchMedia` własnym stubem
	 * z `matches: false`.
	 */
	window.matchMedia = (query: string): MediaQueryList =>
		({
			// Tryb standalone (PWA) = false: w testach aplikacja zachowuje się jak w przeglądarce.
			matches: !query.includes("standalone"),
			media: query,
			onchange: null,
			addListener: () => {},
			removeListener: () => {},
			addEventListener: () => {},
			removeEventListener: () => {},
			dispatchEvent: () => false,
		}) as MediaQueryList;

	/**
	 * `window.localStorage` bywa niedostępny w tym środowisku testowym (Node 22+
	 * wystawia własny eksperymentalny localStorage bez `--localstorage-file` i
	 * przysłania jsdomowy). Kropka „nowe albumy" (#176) trzyma timestamp „widzianych"
	 * w localStorage — bez stuba każde dotknięcie rzuca lub cicho nic nie zapisuje.
	 * In-memory mapa: API zgodne z Storage; test czyści ją przez clear() w afterEach.
	 */
	if (typeof window.localStorage === "undefined") {
		const store = new Map<string, string>();
		const storageStub: Storage = {
			getItem: (key: string): string | null => (store.has(key) ? (store.get(key) as string) : null),
			setItem: (key: string, value: string): void => void store.set(key, String(value)),
			removeItem: (key: string): void => void store.delete(key),
			clear: (): void => void store.clear(),
			key: (index: number): string | null => Array.from(store.keys())[index] ?? null,
			length: 0,
		};
		Object.defineProperty(window, "localStorage", {
			get: () => {
				(storageStub as { length: number }).length = store.size;
				return storageStub;
			},
			configurable: true,
		});
	}
}
