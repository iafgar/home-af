import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import type { UserProfile } from "@shared/schemas";
import { ApiEndpoints } from "@/lib/api";
import { invalidateProfile } from "@/lib/session";
import { broadcastLogout, markSessionEnding } from "@/lib/session-events";
import { useToast } from "@/lib/toast-context";
import { cn } from "@/lib/utils";
import homeLogo from "@/assets/logo.jpg";
import {
    BuildingIcon,
    ImageIcon,
    LogOutIcon,
    MenuIcon,
    PlusSignIcon,
    TrashIcon,
    UserIcon,
    UsersIcon,
    XIcon,
} from "./icons";
import { Spinner } from "./ui/spinner";
import { ThemeToggle } from "./ui/theme-toggle";

export interface SidebarLink {
    label: string;
    to: string;
}

const NAV_ICONS: Record<string, ReactNode> = {
    "/dash/inmuebles/nuevo": <PlusSignIcon size={18} />,
    "/dash/inmuebles/lista": <BuildingIcon size={18} />,
    "/dash/uploads": <ImageIcon size={18} />,
    "/dash/papelera": <TrashIcon size={18} />,
    "/dash/account": <UserIcon size={18} />,
    "/dash/users": <UsersIcon size={18} />,
};

function isLinkActive(pathname: string, to: string): boolean {
    // "Inmuebles" también debe verse activo al editar, pero no al crear.
    if (to === "/dash/inmuebles/lista") {
        return (
            pathname.startsWith("/dash/inmuebles") &&
            !pathname.startsWith("/dash/inmuebles/nuevo")
        );
    }
    return pathname === to || pathname.startsWith(`${to}/`);
}

function pageTitle(pathname: string): string {
    if (pathname.startsWith("/dash/inmuebles/editar")) return "Editar inmueble";
    if (pathname.startsWith("/dash/inmuebles/nuevo")) return "Nuevo inmueble";
    if (pathname.startsWith("/dash/inmuebles")) return "Inmuebles";
    if (pathname.startsWith("/dash/uploads")) return "Archivos";
    if (pathname.startsWith("/dash/papelera")) return "Papelera";
    if (pathname.startsWith("/dash/account")) return "Mi cuenta";
    if (pathname.startsWith("/dash/users")) return "Usuarios";
    return "Panel";
}

function initials(username: string): string {
    const clean = username.trim();
    if (!clean) return "?";
    const parts = clean.split(/[\s._-]+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase();
}

function UserAvatar({ username, size = "md" }: { username: string; size?: "sm" | "md" }) {
    return (
        <span
            className={cn(
                "flex shrink-0 items-center justify-center rounded-full bg-primary/15 font-semibold text-primary ring-1 ring-primary/20",
                size === "sm" ? "size-8 text-xs" : "size-9 text-sm",
            )}
            aria-hidden="true"
        >
            {initials(username)}
        </span>
    );
}

function Sidebar({
    links,
    profile,
    onNavigate,
    onClose,
    onLogout,
    loggingOut,
}: {
    links: SidebarLink[];
    profile: UserProfile;
    onNavigate?: () => void;
    onClose?: () => void;
    onLogout: () => void;
    loggingOut: boolean;
}) {
    const { pathname } = useLocation();
    const gestion = links.filter(
        (link) =>
            link.to.startsWith("/dash/inmuebles") ||
            link.to.includes("uploads") ||
            link.to.includes("papelera"),
    );
    const cuenta = links.filter((link) => !gestion.includes(link));

    const renderLink = (link: SidebarLink) => {
        const active = isLinkActive(pathname, link.to);
        return (
            <Link
                key={link.label}
                to={link.to}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                    "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    active
                        ? "bg-sidebar-active text-sidebar-foreground shadow-sm"
                        : "text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-foreground",
                )}
            >
                <span
                    className={cn(
                        "transition-colors",
                        active ? "text-primary" : "text-sidebar-muted group-hover:text-sidebar-foreground",
                    )}
                >
                    {NAV_ICONS[link.to] ?? <BuildingIcon size={18} />}
                </span>
                {link.label}
            </Link>
        );
    };

    return (
        <aside className="flex h-dvh w-72 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
            <div className="flex h-16 shrink-0 items-center gap-3 border-b border-sidebar-border px-4">
                <img
                    src={homeLogo}
                    alt=""
                    className="h-10 w-auto rounded-md ring-1 ring-white/10"
                />
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold leading-tight">Home Asesores</p>
                    <p className="truncate text-[11px] text-sidebar-muted">Panel de gestión</p>
                </div>
                {onClose && (
                    <button
                        type="button"
                        onClick={onClose}
                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-foreground"
                        aria-label="Cerrar menú"
                    >
                        <XIcon size={18} />
                    </button>
                )}
            </div>

            <nav className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-3 py-4">
                <div className="space-y-1">
                    <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-sidebar-muted/80">
                        Gestión
                    </p>
                    {gestion.map(renderLink)}
                </div>
                {cuenta.length > 0 && (
                    <div className="space-y-1">
                        <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-sidebar-muted/80">
                            Cuenta
                        </p>
                        {cuenta.map(renderLink)}
                    </div>
                )}
            </nav>

            <div className="shrink-0 border-t border-sidebar-border p-3">
                <div className="mb-2 flex items-center gap-3 rounded-lg px-2 py-2">
                    <UserAvatar username={profile.username} />
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-sidebar-foreground">
                            {profile.username}
                        </p>
                        <p className="truncate text-[11px] text-sidebar-muted">
                            {profile.role === "admin" ? "Administrador" : "Usuario"}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={onLogout}
                    disabled={loggingOut}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-muted transition-colors hover:bg-sidebar-hover hover:text-sidebar-foreground disabled:opacity-60"
                >
                    {loggingOut ? <Spinner size="sm" /> : <LogOutIcon size={18} />}
                    {loggingOut ? "Cerrando sesión…" : "Cerrar sesión"}
                </button>
            </div>
        </aside>
    );
}

export function Dashboard({
    links,
    profile,
    children,
}: {
    links: SidebarLink[];
    profile: UserProfile;
    children?: ReactNode;
}) {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const { toast } = useToast();
    const [loggingOut, setLoggingOut] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);

    // Bloquea el scroll del fondo y permite cerrar el drawer con Escape.
    useEffect(() => {
        if (!mobileOpen) return;

        const previousOverflow = document.body.style.overflow;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") setMobileOpen(false);
        };

        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [mobileOpen]);

    const handleLogout = async () => {
        setLoggingOut(true);
        // Antes de revocar: cualquier 401 en vuelo durante el logout no debe
        // convertirse en un toast de error.
        markSessionEnding();
        try {
            const result = await ApiEndpoints.v1.users.logout();
            if (result.isSuccess) {
                toast({ variant: "success", message: "Sesión cerrada correctamente." });
            }
        } finally {
            // Aunque el servidor no responda, la UI cierra sesión localmente:
            // nunca se queda en "Cerrando sesión…".
            invalidateProfile();
            broadcastLogout();
            navigate({ to: "/dash/login" });
        }
    };

    return (
        <div className="flex min-h-dvh bg-canvas text-foreground">
            <div className="sticky top-0 hidden h-dvh shrink-0 self-start lg:block">
                <Sidebar
                    links={links}
                    profile={profile}
                    onLogout={handleLogout}
                    loggingOut={loggingOut}
                />
            </div>

            {mobileOpen && (
                <div className="fixed inset-0 z-50 lg:hidden">
                    <div
                        className="absolute inset-0 animate-fade-in bg-black/60 backdrop-blur-sm"
                        onClick={() => setMobileOpen(false)}
                        aria-hidden="true"
                    />
                    <div className="absolute inset-y-0 left-0 animate-slide-in-left shadow-2xl">
                        <Sidebar
                            links={links}
                            profile={profile}
                            onNavigate={() => setMobileOpen(false)}
                            onClose={() => setMobileOpen(false)}
                            onLogout={handleLogout}
                            loggingOut={loggingOut}
                        />
                    </div>
                </div>
            )}

            <div className="flex min-w-0 flex-1 flex-col">
                <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-canvas px-4 sm:px-6 lg:px-8">
                    <button
                        type="button"
                        onClick={() => setMobileOpen(true)}
                        className="inline-flex size-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
                        aria-label="Abrir menú"
                    >
                        <MenuIcon size={22} />
                    </button>

                    <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-subtle">
                            Panel
                        </p>
                        <p className="truncate text-sm font-semibold text-foreground">
                            {pageTitle(pathname)}
                        </p>
                    </div>

                    <div className="ml-auto flex items-center gap-2">
                        <ThemeToggle />
                        <div className="hidden items-center gap-2.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 sm:flex">
                            <UserAvatar username={profile.username} size="sm" />
                            <div className="hidden min-w-0 md:block">
                                <p className="truncate text-xs font-medium leading-tight text-foreground">
                                    {profile.username}
                                </p>
                                <p className="truncate text-[10px] leading-tight text-subtle">
                                    {profile.email}
                                </p>
                            </div>
                        </div>
                    </div>
                </header>

                <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
                    <div key={pathname} className="mx-auto w-full max-w-7xl animate-fade-in">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}
