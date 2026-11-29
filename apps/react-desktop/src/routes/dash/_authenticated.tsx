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

        const result = await ApiEndpoints.v1.users.ping();
        if (!result.isSuccess) {
            removeClientAuthToken();
            throw redirect({ to: "/dash/login" });
        }
    }
})

function RouteComponent() {
    const links = [
        { label: "Nuevo", to: "/dash/inmuebles/nuevo" },
        { label: "Inmuebles", to: "/dash/inmuebles/lista" },
        { label: "Archivos", to: "/dash/uploads" },
        { label: "Cuenta", to: "/dash/account" },
    ];

    return (
        <>
            <Dashboard links={links}>
                <Outlet />
            </Dashboard>
        </>
    );
}