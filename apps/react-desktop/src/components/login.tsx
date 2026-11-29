import { ApiEndpoints } from "@/lib/api";
import { invalidateProfile } from "@/lib/session";
import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import homeLogo from "@/assets/logo.jpg";
import {
    CheckCircleIcon,
    EyeIcon,
    EyeOffIcon,
    LockIcon,
    UserIcon,
} from "./icons";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Field, FormError, Input } from "./ui/input";
import { ThemeToggle } from "./ui/theme-toggle";

const HIGHLIGHTS = [
    "Publica y actualiza inmuebles en segundos.",
    "Organiza portadas, galerías y archivos.",
    "Administra usuarios y sesiones activas.",
];

export default function Login({ onLoginSuccess }: { onLoginSuccess: string }) {
    const navigate = useNavigate();

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState<null | string>(null);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        const result = await ApiEndpoints.v1.users.login(username, password);
        if (result.isSuccess) {
            // El login setea las cookies HttpOnly; solo hay que invalidar el
            // perfil cacheado para que el dashboard lo vuelva a pedir.
            invalidateProfile();
            navigate({ to: onLoginSuccess });
            return;
        }

        setError(result.error.message);
        setLoading(false);
    };

    return (
        <div className="relative grid min-h-dvh bg-canvas lg:grid-cols-2">
            <div className="absolute right-4 top-4 z-20">
                <ThemeToggle />
            </div>

            {/* Panel de marca */}
            <aside className="relative hidden overflow-hidden bg-brand px-12 py-12 text-sidebar-foreground lg:flex lg:flex-col lg:justify-between">
                <div
                    className="pointer-events-none absolute -left-24 top-1/3 size-96 rounded-full bg-primary/30 blur-3xl"
                    aria-hidden="true"
                />
                <div
                    className="pointer-events-none absolute -bottom-32 -right-16 size-96 rounded-full bg-accent/20 blur-3xl"
                    aria-hidden="true"
                />

                <div className="relative">
                    <img
                        src={homeLogo}
                        alt="Home Asesores Inmobiliarios"
                        className="h-28 w-auto rounded-lg ring-1 ring-white/10"
                    />
                </div>

                <div className="relative max-w-md">
                    <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-sidebar-muted">
                        Panel de gestión
                    </p>
                    <h2 className="font-display text-4xl leading-tight text-white">
                        Tu portafolio inmobiliario, siempre en orden.
                    </h2>
                    <ul className="mt-8 space-y-3">
                        {HIGHLIGHTS.map((item) => (
                            <li key={item} className="flex items-start gap-3 text-sm text-sidebar-muted">
                                <CheckCircleIcon
                                    size={18}
                                    className="mt-0.5 shrink-0 text-mint-leaf-400"
                                />
                                {item}
                            </li>
                        ))}
                    </ul>
                </div>

                <p className="relative text-xs text-sidebar-muted/80">
                    © {new Date().getFullYear()} Home Asesores Inmobiliarios
                </p>
            </aside>

            {/* Formulario */}
            <main className="flex items-center justify-center px-4 py-12 sm:px-8">
                <div className="w-full max-w-md animate-fade-in-up">
                    <div className="mb-8 flex items-center gap-3 lg:hidden">
                        <img
                            src={homeLogo}
                            alt="Home Asesores Inmobiliarios"
                            className="h-16 w-auto rounded-md"
                        />
                    </div>

                    <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
                        Bienvenido de nuevo
                    </h1>
                    <p className="mt-1 text-sm text-muted">
                        Inicia sesión para administrar tus inmuebles.
                    </p>

                    <Card className="mt-6 p-6 sm:p-8">
                        <form onSubmit={handleSubmit} className="space-y-5">
                            <Field label="Usuario" htmlFor="login-username">
                                <Input
                                    id="login-username"
                                    type="text"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    placeholder="tu_usuario"
                                    autoComplete="username"
                                    leadingIcon={<UserIcon size={17} />}
                                    required
                                    autoFocus
                                />
                            </Field>

                            <Field label="Contraseña" htmlFor="login-password">
                                <div className="relative">
                                    <Input
                                        id="login-password"
                                        type={showPassword ? "text" : "password"}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="••••••••"
                                        autoComplete="current-password"
                                        leadingIcon={<LockIcon size={17} />}
                                        className="pr-10"
                                        required
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((value) => !value)}
                                        className="absolute right-2 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-subtle transition-colors hover:bg-surface-muted hover:text-foreground"
                                        aria-label={
                                            showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                                        }
                                    >
                                        {showPassword ? (
                                            <EyeOffIcon size={17} />
                                        ) : (
                                            <EyeIcon size={17} />
                                        )}
                                    </button>
                                </div>
                            </Field>

                            {error && <FormError>{error}</FormError>}

                            <Button
                                type="submit"
                                fullWidth
                                size="lg"
                                loading={loading}
                                loadingText="Iniciando sesión…"
                            >
                                Iniciar sesión
                            </Button>
                        </form>
                    </Card>

                    <p className="mt-6 text-center text-xs text-subtle">
                        ¿Problemas para acceder? Contacta al administrador de tu cuenta.
                    </p>
                </div>
            </main>
        </div>
    );
}
