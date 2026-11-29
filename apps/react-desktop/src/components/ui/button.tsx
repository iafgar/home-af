import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { buttonVariants, type ButtonSize, type ButtonVariant } from "./button-styles";
import { Spinner, type SpinnerSize } from "./spinner";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: ButtonVariant;
    size?: ButtonSize;
    loading?: boolean;
    loadingText?: ReactNode;
    fullWidth?: boolean;
    leftIcon?: ReactNode;
    rightIcon?: ReactNode;
    spinnerSize?: SpinnerSize;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
    {
        variant = "primary",
        size = "md",
        loading = false,
        loadingText,
        fullWidth = false,
        leftIcon,
        rightIcon,
        spinnerSize,
        className,
        children,
        disabled,
        type = "button",
        ...props
    },
    ref,
) {
    return (
        <button
            ref={ref}
            type={type}
            disabled={disabled || loading}
            aria-busy={loading || undefined}
            className={buttonVariants({ variant, size, fullWidth, className })}
            {...props}
        >
            {loading ? (
                <Spinner size={spinnerSize ?? (size === "lg" ? "md" : "sm")} label="Procesando…" />
            ) : (
                leftIcon
            )}
            {loading && loadingText ? loadingText : children}
            {!loading && rightIcon}
        </button>
    );
});
