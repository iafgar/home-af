import { useCallback, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { ThemeContext, type Theme } from "./theme-context";

const STORAGE_KEY = "home-af-theme";

function systemTheme(): Theme {
    if (typeof window === "undefined") return "light";
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function storedTheme(): Theme | null {
    try {
        const value = localStorage.getItem(STORAGE_KEY);
        return value === "light" || value === "dark" ? value : null;
    } catch {
        return null;
    }
}

export function ThemeProvider({
    children,
    active = true,
}: {
    children: ReactNode;
    /** Solo se aplica (y persiste) cuando la ruta activa pertenece al dashboard. */
    active?: boolean;
}) {
    const [theme, setThemeState] = useState<Theme>(() => storedTheme() ?? systemTheme());

    useLayoutEffect(() => {
        const root = document.documentElement;

        if (!active) {
            // Fuera del dashboard no se contamina la web pública: se fuerza claro.
            root.classList.remove("dark");
            root.style.colorScheme = "light";
            return;
        }

        root.classList.toggle("dark", theme === "dark");
        root.style.colorScheme = theme;
        try {
            localStorage.setItem(STORAGE_KEY, theme);
        } catch {
            // Modo privado o almacenamiento bloqueado: el tema sigue funcionando
            // durante la sesión aunque no se pueda persistir.
        }
    }, [theme, active]);

    const setTheme = useCallback((next: Theme) => setThemeState(next), []);

    const toggleTheme = useCallback(() => {
        setThemeState((current) => (current === "dark" ? "light" : "dark"));
    }, []);

    const value = useMemo(
        () => ({ theme, setTheme, toggleTheme }),
        [theme, setTheme, toggleTheme],
    );

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
