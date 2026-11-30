import { useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import homeLogo from "@/assets/logo.jpg";
import { cn } from "@/lib/utils";
import { MenuIcon, XIcon } from "./icons";

export type NavItem = {
    label: string;
    to: "/" | "/inmuebles";
    hash?: string;
};

export function Header({ navItems }: { navItems: NavItem[] }) {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const { pathname, hash } = useLocation();

    const close = () => setIsMenuOpen(false);

    // Los dos enlaces de la home comparten pathname: solo el que coincide con
    // el hash actual debe verse activo.
    const isActive = (item: NavItem) => {
        if (item.to !== "/") {
            return pathname === item.to || pathname.startsWith(`${item.to}/`);
        }
        const currentHash = hash.replace(/^#/, "");
        // Sin hash explícito, la home está al inicio de la página.
        if (item.hash === "banner" && currentHash === "") return pathname === "/";
        return pathname === "/" && currentHash === item.hash;
    };

    return (
        <header className="sticky top-0 z-40 border-b border-sidebar-border bg-brand text-sidebar-foreground">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
                <Link
                    to="/"
                    className="flex shrink-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                    aria-label="Home Asesores Inmobiliarios — inicio"
                >
                    <img
                        src={homeLogo}
                        alt=""
                        className="h-11 w-auto rounded-md ring-1 ring-white/10"
                    />
                </Link>

                <nav className="hidden items-center gap-1 md:flex" aria-label="Navegación principal">
                    {navItems.map((item) => (
                        <Link
                            key={item.label}
                            to={item.to}
                            hash={item.hash}
                            aria-current={isActive(item) ? "page" : undefined}
                            className={cn(
                                "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                                isActive(item)
                                    ? "bg-sidebar-active text-sidebar-foreground"
                                    : "text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-foreground",
                            )}
                        >
                            {item.label}
                        </Link>
                    ))}
                </nav>

                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => setIsMenuOpen((open) => !open)}
                        className="inline-flex size-9 items-center justify-center rounded-lg text-sidebar-muted transition-colors hover:bg-sidebar-hover hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 md:hidden"
                        aria-label={isMenuOpen ? "Cerrar menú" : "Abrir menú"}
                        aria-expanded={isMenuOpen}
                    >
                        {isMenuOpen ? <XIcon size={22} /> : <MenuIcon size={22} />}
                    </button>
                </div>
            </div>

            {isMenuOpen && (
                <div className="animate-fade-in border-t border-sidebar-border bg-brand md:hidden">
                    <nav
                        className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-3"
                        aria-label="Navegación móvil"
                    >
                        {navItems.map((item) => (
                            <Link
                                key={item.label}
                                to={item.to}
                                hash={item.hash}
                                onClick={close}
                                aria-current={isActive(item) ? "page" : undefined}
                                className={cn(
                                    "rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                                    isActive(item)
                                        ? "bg-sidebar-active text-sidebar-foreground"
                                        : "text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-foreground",
                                )}
                            >
                                {item.label}
                            </Link>
                        ))}
                    </nav>
                </div>
            )}
        </header>
    );
}
