import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import { AlertTriangleIcon, SparklesIcon } from "../icons";

export function EmptyState({
    icon,
    title,
    description,
    action,
    className,
}: {
    icon?: ReactNode;
    title: string;
    description?: string;
    action?: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cn(
                "flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-surface px-6 py-14 text-center",
                className,
            )}
        >
            <span className="flex size-12 items-center justify-center rounded-full bg-surface-muted text-subtle">
                {icon ?? <SparklesIcon size={22} />}
            </span>
            <div className="space-y-1">
                <p className="font-medium text-foreground">{title}</p>
                {description && <p className="mx-auto max-w-md text-sm text-muted">{description}</p>}
            </div>
            {action}
        </div>
    );
}

export function ErrorState({
    title = "Algo salió mal",
    description,
    action,
    className,
}: {
    title?: string;
    description?: string;
    action?: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cn(
                "flex flex-col items-center justify-center gap-3 rounded-xl border border-danger/20 bg-danger-soft/40 px-6 py-12 text-center",
                className,
            )}
        >
            <span className="flex size-12 items-center justify-center rounded-full bg-danger-soft text-danger">
                <AlertTriangleIcon size={22} />
            </span>
            <div className="space-y-1">
                <p className="font-medium text-foreground">{title}</p>
                {description && <p className="mx-auto max-w-md text-sm text-muted">{description}</p>}
            </div>
            {action}
        </div>
    );
}
