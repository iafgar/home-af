import { createFileRoute, redirect } from '@tanstack/react-router'
import Login from '@/components/login'
import { getCachedProfile } from '@/lib/session';

export const Route = createFileRoute('/dash/login')({
    component: RouteComponent,
    beforeLoad: async () => {
        // Con cookies HttpOnly el frontend no puede mirar un token local:
        // se le pregunta una vez al servidor si ya hay sesión.
        const profile = await getCachedProfile();
        if (profile != null) {
            throw redirect({ to: "/dash/inmuebles/lista" });
        }
    }
})

function RouteComponent() {
    return (<>
        <Login onLoginSuccess={"/dash/inmuebles/lista"} />
    </>);
}
