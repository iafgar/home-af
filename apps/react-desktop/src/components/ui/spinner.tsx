import { cn } from "@/lib/utils";

const sizes = {
    xs: "size-3.5",
    sm: "size-4",
    md: "size-6",
    lg: "size-9",
    xl: "size-12",
} as const;

export type SpinnerSize = keyof typeof sizes;

export function Spinner({
    size = "md",
    className,
    label = "Cargando…",
}: {
    size?: SpinnerSize;
    className?: string;
    label?: string;
}) {
    return (
        <span
            role="status"
            aria-live="polite"
            className={cn("inline-flex shrink-0 items-center justify-center", className)}
        >
            <svg
                className={cn("animate-spin", sizes[size])}
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
            >
                <circle
                    cx="12"
                    cy="12"
                    r="9"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    className="opacity-20"
                />
                <path
                    d="M21 12a9 9 0 0 0-9-9"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                />
            </svg>
            <span className="sr-only">{label}</span>
        </span>
    );
}
