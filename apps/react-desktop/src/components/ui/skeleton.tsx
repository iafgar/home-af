import { cn } from "@/lib/utils";
import { Spinner, type SpinnerSize } from "./spinner";

export function SkeletonBlock({ className }: { className?: string }) {
    return <div className={cn("skeleton", className)} aria-hidden="true" />;
}

export function CardGridSkeleton({
    count = 8,
    className,
}: {
    count?: number;
    className?: string;
}) {
    return (
        <div
            className={cn(
                "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
                className,
            )}
            aria-busy="true"
            aria-label="Cargando inmuebles"
        >
            {Array.from({ length: count }, (_, index) => (
                <div
                    key={index}
                    className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm"
                >
                    <SkeletonBlock className="aspect-[4/3] w-full rounded-none" />
                    <div className="space-y-3 p-4">
                        <SkeletonBlock className="h-4 w-3/4" />
                        <SkeletonBlock className="h-3 w-1/2" />
                        <div className="flex gap-2 pt-2">
                            <SkeletonBlock className="h-6 w-16 rounded-full" />
                            <SkeletonBlock className="h-6 w-20 rounded-full" />
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}

export function TableSkeleton({
    rows = 8,
    columns = 6,
    className,
}: {
    rows?: number;
    columns?: number;
    className?: string;
}) {
    return (
        <div
            className={cn(
                "overflow-hidden rounded-xl border border-border bg-surface shadow-sm",
                className,
            )}
            aria-busy="true"
            aria-label="Cargando tabla"
        >
            <div className="flex gap-4 border-b border-border bg-surface-muted px-4 py-3">
                {Array.from({ length: columns }, (_, index) => (
                    <SkeletonBlock key={index} className="h-3 flex-1" />
                ))}
            </div>
            <div className="divide-y divide-border">
                {Array.from({ length: rows }, (_, row) => (
                    <div key={row} className="flex gap-4 px-4 py-3.5">
                        {Array.from({ length: columns }, (_, column) => (
                            <SkeletonBlock
                                key={column}
                                className={cn("h-3 flex-1", column === 0 && "max-w-16")}
                            />
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
}

export function GallerySkeleton({
    count = 12,
    className,
}: {
    count?: number;
    className?: string;
}) {
    return (
        <div
            className={cn(
                "grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6",
                className,
            )}
            aria-busy="true"
            aria-label="Cargando archivos"
        >
            {Array.from({ length: count }, (_, index) => (
                <SkeletonBlock key={index} className="aspect-square w-full rounded-xl" />
            ))}
        </div>
    );
}

export function ListSkeleton({
    rows = 3,
    className,
}: {
    rows?: number;
    className?: string;
}) {
    return (
        <div className={cn("space-y-3", className)} aria-busy="true" aria-label="Cargando lista">
            {Array.from({ length: rows }, (_, index) => (
                <div
                    key={index}
                    className="flex items-center justify-between gap-4 rounded-lg border border-border px-4 py-3"
                >
                    <div className="w-full space-y-2">
                        <SkeletonBlock className="h-3 w-2/3" />
                        <SkeletonBlock className="h-3 w-1/3" />
                    </div>
                    <SkeletonBlock className="h-7 w-16 rounded-md" />
                </div>
            ))}
        </div>
    );
}

export function FormSkeleton({ className }: { className?: string }) {
    return (
        <div
            className={cn(
                "mx-auto w-full max-w-4xl space-y-6 rounded-xl border border-border bg-surface p-5 shadow-sm sm:p-6",
                className,
            )}
            aria-busy="true"
            aria-label="Cargando formulario"
        >
            <SkeletonBlock className="h-6 w-48" />
            {Array.from({ length: 4 }, (_, section) => (
                <div key={section} className="space-y-3">
                    <SkeletonBlock className="h-3 w-32" />
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {Array.from({ length: 3 }, (_, field) => (
                            <div key={field} className="space-y-2">
                                <SkeletonBlock className="h-3 w-20" />
                                <SkeletonBlock className="h-10 w-full rounded-lg" />
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}

export function DetailSkeleton({ className }: { className?: string }) {
    return (
        <div
            className={cn("mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8", className)}
            aria-busy="true"
            aria-label="Cargando inmueble"
        >
            <SkeletonBlock className="h-4 w-32" />
            <SkeletonBlock className="h-[340px] w-full rounded-2xl sm:h-[440px] lg:h-[560px]" />
            <SkeletonBlock className="h-28 w-full rounded-xl" />
            <div className="flex flex-wrap gap-2">
                <SkeletonBlock className="h-6 w-24 rounded-full" />
                <SkeletonBlock className="h-6 w-32 rounded-full" />
                <SkeletonBlock className="h-6 w-20 rounded-full" />
            </div>
            <div className="max-w-3xl space-y-3">
                <SkeletonBlock className="h-3 w-28" />
                <SkeletonBlock className="h-6 w-2/3" />
                <SkeletonBlock className="h-16 w-full" />
            </div>
            <SkeletonBlock className="h-72 w-full rounded-2xl" />
            <div className="grid gap-6 lg:grid-cols-2">
                <SkeletonBlock className="h-64 w-full rounded-xl" />
                <SkeletonBlock className="h-64 w-full rounded-xl" />
            </div>
            <SkeletonBlock className="h-40 w-full rounded-xl" />
        </div>
    );
}

export function PageLoader({
    label = "Cargando…",
    size = "lg",
    className,
}: {
    label?: string;
    size?: SpinnerSize;
    className?: string;
}) {
    return (
        <div
            className={cn(
                "flex min-h-[40vh] w-full flex-col items-center justify-center gap-3 text-muted",
                className,
            )}
        >
            <Spinner size={size} className="text-primary" />
            <p className="text-sm" role="status">
                {label}
            </p>
        </div>
    );
}
