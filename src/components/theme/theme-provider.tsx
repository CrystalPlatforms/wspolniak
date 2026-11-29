// SPDX-License-Identifier: AGPL-3.0-or-later
import * as React from "react";

type Theme = "dark" | "light" | "system";

type ThemeProviderProps = {
	children: React.ReactNode;
	defaultTheme?: Theme;
	storageKey?: string;
};

type ThemeProviderState = {
	theme: Theme;
	setTheme: (theme: Theme) => void;
	resolvedTheme?: "light" | "dark";
};

const initialState: ThemeProviderState = {
	theme: "system",
	setTheme: () => null,
	resolvedTheme: undefined,
};

const ThemeProviderContext = React.createContext<ThemeProviderState>(initialState);

export function ThemeProvider({
	children,
	defaultTheme = "system",
	storageKey = "ui-theme",
	...props
}: ThemeProviderProps) {
	const [theme, setThemeState] = React.useState<Theme>(() => {
		// During SSR, always return the default theme to avoid hydration mismatch
		if (typeof window === "undefined") {
			return defaultTheme;
		}

		// Client-side: try to get theme from localStorage
		try {
			const stored = localStorage.getItem(storageKey) as Theme;
			return stored || defaultTheme;
		} catch {
			return defaultTheme;
		}
	});

	const [systemTheme, setSystemTheme] = React.useState<"light" | "dark" | undefined>(() => {
		if (typeof window === "undefined") {
			return undefined;
		}

		return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
	});

	const [isMounted, setIsMounted] = React.useState(false);

	const resolvedTheme = theme === "system" ? systemTheme : theme;

	const setTheme = React.useCallback(
		(newTheme: Theme) => {
			try {
				localStorage.setItem(storageKey, newTheme);
			} catch {
				// Ignore localStorage errors
			}
			setThemeState(newTheme);
		},
		[storageKey],
	);

	const applyTheme = React.useCallback((targetTheme: "light" | "dark" | undefined) => {
		if (!targetTheme || typeof document === "undefined") return;

		const root = document.documentElement;
		root.classList.remove("light", "dark");
		root.classList.add(targetTheme);
	}, []);

	// Apply theme on mount and when resolvedTheme changes
	React.useEffect(() => {
		if (isMounted) {
			applyTheme(resolvedTheme);
		}
	}, [resolvedTheme, applyTheme, isMounted]);

	// Handle system theme changes
	React.useEffect(() => {
		const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

		const handleSystemThemeChange = (e: MediaQueryListEvent) => {
			setSystemTheme(e.matches ? "dark" : "light");
		};

		mediaQuery.addEventListener("change", handleSystemThemeChange);

		return () => {
			mediaQuery.removeEventListener("change", handleSystemThemeChange);
		};
	}, []);

	// Hydration effect - apply theme immediately on client
	React.useEffect(() => {
		setIsMounted(true);

		// Immediately apply the correct theme on hydration
		const currentTheme = theme === "system" ? systemTheme : theme;
		applyTheme(currentTheme);
	}, [theme, systemTheme, applyTheme]);

	const value = React.useMemo(
		() => ({
			theme,
			setTheme,
			resolvedTheme: isMounted ? resolvedTheme : undefined,
		}),
		[theme, setTheme, resolvedTheme, isMounted],
	);

	return (
		<ThemeProviderContext.Provider {...props} value={value}>
			{children}
		</ThemeProviderContext.Provider>
	);
}

export const useTheme = () => React.useContext(ThemeProviderContext);

/**
 * Skrypt do <head>, renderowany SSR — nakłada klasę motywu (light/dark) NA
 * <html> PRZED pierwszym malowaniem (zero FOUC): splash, skeletony i cały shell
 * dostają od pierwszej klatki właściwe (ciemne/jasne) wartości zmiennych motywu.
 * Zastępuje dawniejszy skrypt wstrzykiwany useEffectem po hydratacji (za późno
 * na splash). Logika 1:1 z domyślnymi propsami ThemeProvidera (storageKey
 * "ui-theme", default "system").
 */
export function ThemeHeadScript() {
	const script =
		"try{var t=localStorage.getItem('ui-theme')||'system';" +
		"var s=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';" +
		"var r=t==='system'?s:t;" +
		"var d=document.documentElement;d.classList.remove('light','dark');" +
		"d.classList.add(r)}catch(e){}";
	return <script>{script}</script>;
}
