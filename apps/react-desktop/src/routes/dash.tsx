import { createFileRoute, Outlet, useLocation } from '@tanstack/react-router'

export const Route = createFileRoute('/dash')({
    component: RouteComponent,
    notFoundComponent: notFoundComponent,
})

function notFoundComponent() {
    const location = useLocation();
    return (
        <>
            <h1>Error 404</h1>
            <p>{location.href} not found.</p>
        </>
    );
}

function RouteComponent() {
    return (
        <>
            <Outlet />
        </>
    );
}