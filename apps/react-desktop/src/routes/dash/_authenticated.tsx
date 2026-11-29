import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { Dashboard } from '@/components/dashboard';
import { ApiEndpoints, getClientAuthToken, removeClientAuthToken } from '@/lib/api';

export const Route = createFileRoute('/dash/_authenticated')({
    component: RouteComponent,
    beforeLoad: async () => {
        const token = getClientAuthToken();
        if (!token) {
            throw redirect({ to: "/dash/login" });
        }

        // me() valida la sesión igual que ping(), pero además devuelve el
        // perfil. Las rutas hijas usan ese perfil, p.ej. el rol de /dash/users.
        const result = await ApiEndpoints.v1.users.me();
        if (!result.isSuccess) {
            removeClientAuthToken();
            throw redirect({ to: "/dash/login" });
        }

        return { profile: result.value };
    }
})

function RouteComponent() {
    const { profile } = Route.useRouteContext();

    const links = [
        { label: "Nuevo", to: "/dash/inmuebles/nuevo" },
        { label: "Inmuebles", to: "/dash/inmuebles/lista" },
        { label: "Archivos", to: "/dash/uploads" },
        { label: "Cuenta", to: "/dash/account" },
        // Solo los administradores ven el panel de usuarios. Escribir la URL
        // a mano redirige (ver users.tsx) y la API responde 403 igualmente.
        ...(profile.role === "admin" ? [{ label: "Usuarios", to: "/dash/users" }] : []),
    ];

    return (
        <>
            <Dashboard links={links}>
                <Outlet />
            </Dashboard>
        </>
    );
}
