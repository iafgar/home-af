import {
    forwardRef,
    type InputHTMLAttributes,
    type ReactNode,
    type SelectHTMLAttributes,
    type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";
import { ChevronDownIcon } from "../icons";

const fieldBase =
    "w-full rounded-lg border border-border bg-surface text-sm text-foreground shadow-xs outline-none transition " +
    "placeholder:text-subtle hover:border-border-strong " +
    "focus:border-primary focus:ring-2 focus:ring-ring/30 " +
    "disabled:cursor-not-allowed disabled:opacity-60";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
    leadingIcon?: ReactNode;
    invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
    { className, leadingIcon, invalid, ...props },
    ref,
) {
    return (
        <div className="relative w-full">
            {leadingIcon && (
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle">
                    {leadingIcon}
                </span>
            )}
            <input
                ref={ref}
                aria-invalid={invalid || undefined}
                className={cn(
                    fieldBase,
                    "h-10 px-3",
                    Boolean(leadingIcon) && "pl-10",
                    invalid && "border-danger focus:border-danger focus:ring-danger/25",
                    className,
                )}
                {...props}
            />
        </div>
    );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
    invalid?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
    { className, invalid, rows = 4, ...props },
    ref,
) {
    return (
        <textarea
            ref={ref}
            rows={rows}
            aria-invalid={invalid || undefined}
            className={cn(
                fieldBase,
                "min-h-24 resize-y px-3 py-2 leading-relaxed",
                invalid && "border-danger focus:border-danger focus:ring-danger/25",
                className,
            )}
            {...props}
        />
    );
});

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
    invalid?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
    { className, invalid, children, ...props },
    ref,
) {
    return (
        <div className="relative w-full">
            <select
                ref={ref}
                aria-invalid={invalid || undefined}
                className={cn(
                    fieldBase,
                    "h-10 cursor-pointer appearance-none px-3 pr-9",
                    invalid && "border-danger focus:border-danger focus:ring-danger/25",
                    className,
                )}
                {...props}
            >
                {children}
            </select>
            <ChevronDownIcon
                size={16}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-subtle"
            />
        </div>
    );
});

export function Field({
    label,
    htmlFor,
    hint,
    error,
    className,
    children,
}: {
    label: ReactNode;
    htmlFor?: string;
    hint?: ReactNode;
    error?: ReactNode;
    className?: string;
    children: ReactNode;
}) {
    return (
        <div className={cn("flex w-full flex-col gap-1.5", className)}>
            <label htmlFor={htmlFor} className="text-xs font-medium text-muted">
                {label}
            </label>
            {children}
            {error ? (
                <p role="alert" className="text-xs text-danger">
                    {error}
                </p>
            ) : hint ? (
                <p className="text-xs text-subtle">{hint}</p>
            ) : null}
        </div>
    );
}

export function FormError({ children }: { children: ReactNode }) {
    return (
        <p
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-sm text-danger-foreground"
        >
            {children}
        </p>
    );
}
