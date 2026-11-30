import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { Dashboard } from '@/components/dashboard';
import { getCachedProfile } from '@/lib/session';

export const Route = createFileRoute('/dash/_authenticated')({
    component: RouteComponent,
    beforeLoad: async () => {
        // getCachedProfile() reutiliza el perfil durante 5 min. El primer
        // acceso de cada carga de página consulta GET /users/me; las
        // navegaciones siguientes no repiten el request. Las rutas hijas
        // usan el perfil del context (p.ej. el rol de /dash/users).
        const profile = await getCachedProfile();
        if (profile == null) {
            throw redirect({ to: "/dash/login" });
        }

        return { profile };
    }
})

function RouteComponent() {
    const { profile } = Route.useRouteContext();

    const links = [
        { label: "Nuevo", to: "/dash/inmuebles/nuevo" },
        { label: "Inmuebles", to: "/dash/inmuebles/lista" },
        { label: "Archivos", to: "/dash/uploads" },
        { label: "Papelera", to: "/dash/papelera" },
        { label: "Cuenta", to: "/dash/account" },
        // Solo los administradores ven el panel de usuarios. Escribir la URL
        // a mano redirige (ver users.tsx) y la API responde 403 igualmente.
        ...(profile.role === "admin" ? [{ label: "Usuarios", to: "/dash/users" }] : []),
    ];

    return (
        <>
            <Dashboard links={links} profile={profile}>
                <Outlet />
            </Dashboard>
        </>
    );
}
