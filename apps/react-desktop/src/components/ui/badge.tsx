import { cn } from "@/lib/utils";

export type BadgeTone = "neutral" | "primary" | "success" | "danger" | "warning" | "info" | "accent" | "overlay";

const tones: Record<BadgeTone, string> = {
    neutral: "border-border bg-surface-muted text-muted",
    primary: "border-primary/20 bg-primary-soft text-primary",
    success: "border-success/25 bg-success-soft text-success-foreground",
    danger: "border-danger/25 bg-danger-soft text-danger-foreground",
    warning: "border-warning/25 bg-warning-soft text-warning-foreground",
    info: "border-info/25 bg-info-soft text-info-foreground",
    accent: "border-accent/25 bg-accent-soft text-accent",
    overlay: "border-white/25 bg-black/40 text-white backdrop-blur-sm",
};

export function Badge({
    tone = "neutral",
    className,
    children,
}: {
    tone?: BadgeTone;
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <span
            className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
                tones[tone],
                className,
            )}
        >
            {children}
        </span>
    );
}
