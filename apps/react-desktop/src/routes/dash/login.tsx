import { createFileRoute, redirect } from '@tanstack/react-router'
import Login from '@/components/login'

export const Route = createFileRoute('/dash/login')({
    component: RouteComponent,
    beforeLoad: () => {
        const token = localStorage.getItem("access_token");
        if (token) {
            throw redirect({ to: "/dash/inmuebles/lista" });
        }
    }
})

function RouteComponent() {
    return (<>
        <Login onLoginSuccess={"/dash/inmuebles/lista"} />
    </>);
}
