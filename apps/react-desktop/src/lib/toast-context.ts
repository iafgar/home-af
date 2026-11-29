import { createContext, useContext } from "react";

export type ToastVariant = "success" | "error" | "warning" | "info";

export interface Toast {
    id: string;
    message: string;
    description?: string;
    variant: ToastVariant;
    duration?: number;
}

export type ToastOptions = Omit<Toast, "id">;

export interface ToastContextValue {
    toast: (options: ToastOptions) => void;
    dismiss: (id: string) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
    const ctx = useContext(ToastContext);
    if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
    return ctx;
}
