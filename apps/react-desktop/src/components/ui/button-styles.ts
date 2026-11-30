import { cn } from "@/lib/utils";

export type ButtonVariant =
    | "primary"
    | "secondary"
    | "outline"
    | "ghost"
    | "ghostDanger"
    | "danger"
    | "success"
    | "link"
    | "linkDanger";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

export const buttonBase =
    "inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-all duration-150 " +
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas " +
    "disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]";

export const buttonSizes: Record<ButtonSize, string> = {
    sm: "h-8 px-3 text-xs",
    md: "h-10 px-4 text-sm",
    lg: "h-11 px-5 text-sm",
    icon: "size-9",
};

export const buttonVariantsMap: Record<ButtonVariant, string> = {
    primary: "bg-primary text-on-primary shadow-sm hover:bg-primary-hover",
    secondary: "border border-border bg-surface-muted text-foreground hover:bg-surface-strong",
    outline: "border border-border bg-transparent text-foreground hover:bg-surface-muted",
    ghost: "bg-transparent text-muted hover:bg-surface-muted hover:text-foreground",
    ghostDanger: "bg-transparent text-danger hover:bg-danger-soft hover:text-danger-foreground",
    danger: "bg-danger text-white shadow-sm hover:bg-danger-hover dark:text-[#2b0f0f]",
    success: "bg-success text-white shadow-sm hover:bg-success-hover dark:text-[#06281a]",
    link: "h-auto bg-transparent p-0 text-sm font-medium text-primary underline-offset-4 hover:underline",
    linkDanger: "h-auto bg-transparent p-0 text-sm font-medium text-danger underline-offset-4 hover:underline",
};

export function buttonVariants({
    variant = "primary",
    size = "md",
    fullWidth = false,
    className,
}: {
    variant?: ButtonVariant;
    size?: ButtonSize;
    fullWidth?: boolean;
    className?: string;
} = {}): string {
    return cn(buttonBase, buttonSizes[size], buttonVariantsMap[variant], fullWidth && "w-full", className);
}
