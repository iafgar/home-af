import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme-context";
import { MoonIcon, SunIcon } from "../icons";

export function ThemeToggle({
    tone = "default",
    className,
}: {
    tone?: "default" | "sidebar";
    className?: string;
}) {
    const { theme, toggleTheme } = useTheme();
    const isDark = theme === "dark";

    return (
        <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Activar modo claro" : "Activar modo oscuro"}
            title={isDark ? "Modo claro" : "Modo oscuro"}
            className={cn(
                "relative inline-flex size-9 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2",
                tone === "sidebar"
                    ? "text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-foreground focus-visible:ring-white/40"
                    : "text-muted hover:bg-surface-muted hover:text-foreground focus-visible:ring-ring",
                className,
            )}
        >
            <SunIcon
                size={19}
                className={cn(
                    "absolute transition-all duration-300",
                    isDark ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100",
                )}
            />
            <MoonIcon
                size={19}
                className={cn(
                    "absolute transition-all duration-300",
                    isDark ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0",
                )}
            />
        </button>
    );
}
