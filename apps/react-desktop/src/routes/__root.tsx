import * as React from 'react'
import { Outlet, createRootRoute } from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools'
import { ToastProvider } from '@/components/toast';

export const Route = createRootRoute({
    component: RootComponent,
})

function RootComponent() {

    return (
        <>
            <TanStackRouterDevtools />
            <React.Fragment>
                <ToastProvider>
                    <Outlet />
                </ToastProvider>
            </React.Fragment>
        </>
    );
}