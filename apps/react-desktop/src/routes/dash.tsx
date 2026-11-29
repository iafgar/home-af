import { createFileRoute, Link, Outlet, useLocation } from '@tanstack/react-router'
import { buttonVariants } from '@/components/ui/button-styles';
import { ArrowLeftIcon } from '@/components/icons';

export const Route = createFileRoute('/dash')({
    component: RouteComponent,
    notFoundComponent: NotFoundComponent,
})

function NotFoundComponent() {
    const location = useLocation();
    return (
        <div className="flex min-h-dvh items-center justify-center bg-canvas px-4">
            <div className="w-full max-w-md rounded-xl border border-border bg-surface p-8 text-center shadow-sm">
                <p className="font-display text-6xl font-semibold text-primary">404</p>
                <h1 className="mt-2 text-lg font-semibold text-foreground">Página no encontrada</h1>
                <p className="mt-1 break-all text-sm text-muted">
                    No encontramos <code className="font-mono text-xs">{location.href}</code>
                </p>
                <Link to="/dash/inmuebles/lista" className={buttonVariants({ className: "mt-6" })}>
                    <ArrowLeftIcon size={16} />
                    Volver al panel
                </Link>
            </div>
        </div>
    );
}

function RouteComponent() {
    return (
        <>
            <Outlet />
        </>
    );
}
