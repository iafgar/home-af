import * as React from 'react'
import { Outlet, createRootRoute, useLocation } from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools'
import { ToastProvider } from '@/components/toast';
import { ThemeProvider } from '@/lib/theme';

export const Route = createRootRoute({
    component: RootComponent,
})

function RootComponent() {
    const { pathname } = useLocation();
    // El tema oscuro solo se aplica dentro del dashboard. La web pública
    // permanece siempre en claro aunque el dashboard esté en oscuro.
    const isDashboard = pathname === "/dash" || pathname.startsWith("/dash/");

    return (
        <>
            <TanStackRouterDevtools />
            <React.Fragment>
                <ThemeProvider active={isDashboard}>
                    <ToastProvider>
                        <Outlet />
                    </ToastProvider>
                </ThemeProvider>
            </React.Fragment>
        </>
    );
}
