import { useState, useEffect, useCallback, useRef } from "react";
import { cn } from "@/lib/utils";
import { isSessionEnding } from "@/lib/session-events";
import {
    ToastContext,
    type Toast,
    type ToastOptions,
    type ToastVariant,
} from "@/lib/toast-context";

const icons: Record<ToastVariant, React.ReactNode> = {
    success: (
        <svg viewBox="0 0 20 20" fill="currentColor" className="size-5">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
        </svg>
    ),
    error: (
        <svg viewBox="0 0 20 20" fill="currentColor" className="size-5">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
        </svg>
    ),
    warning: (
        <svg viewBox="0 0 20 20" fill="currentColor" className="size-5">
            <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
        </svg>
    ),
    info: (
        <svg viewBox="0 0 20 20" fill="currentColor" className="size-5">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z" clipRule="evenodd" />
        </svg>
    ),
};

const variantStyles: Record<ToastVariant, { container: string; icon: string; bar: string }> = {
    success: {
        container: "border-success/30 bg-surface shadow-[0_12px_40px_-12px_rgba(0,0,0,0.35)]",
        icon: "text-success",
        bar: "bg-success",
    },
    error: {
        container: "border-danger/30 bg-surface shadow-[0_12px_40px_-12px_rgba(0,0,0,0.35)]",
        icon: "text-danger",
        bar: "bg-danger",
    },
    warning: {
        container: "border-warning/30 bg-surface shadow-[0_12px_40px_-12px_rgba(0,0,0,0.35)]",
        icon: "text-warning",
        bar: "bg-warning",
    },
    info: {
        container: "border-info/30 bg-surface shadow-[0_12px_40px_-12px_rgba(0,0,0,0.35)]",
        icon: "text-info",
        bar: "bg-info",
    },
};

interface ToastItemProps {
    toast: Toast;
    onDismiss: (id: string) => void;
}

function ToastItem({ toast, onDismiss }: ToastItemProps) {
    const [visible, setVisible] = useState(false);
    const [progress, setProgress] = useState(100);
    const duration = toast.duration ?? 4000;
    const styles = variantStyles[toast.variant];

    useEffect(() => {
        requestAnimationFrame(() => setVisible(true));
    }, []);

    useEffect(() => {
        const start = Date.now();
        const frame = () => {
            const elapsed = Date.now() - start;
            const remaining = Math.max(0, 100 - (elapsed / duration) * 100);
            setProgress(remaining);
            if (remaining > 0) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
    }, [duration]);

    useEffect(() => {
        const timer = setTimeout(() => {
            setVisible(false);
            setTimeout(() => onDismiss(toast.id), 300);
        }, duration);
        return () => clearTimeout(timer);
    }, [toast.id, duration, onDismiss]);

    const handleDismiss = () => {
        setVisible(false);
        setTimeout(() => onDismiss(toast.id), 300);
    };

    return (
        <div
            role="alert"
            aria-live="assertive"
            className={cn(
                "pointer-events-auto relative w-full overflow-hidden rounded-xl border sm:w-80",
                "transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]",
                styles.container,
                visible
                    ? "translate-x-0 scale-100 opacity-100"
                    : "translate-x-8 scale-95 opacity-0",
            )}
        >
            <div className="flex items-start gap-3 px-4 pb-3 pt-4">
                <span className={cn("mt-0.5 shrink-0", styles.icon)}>{icons[toast.variant]}</span>
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold leading-snug text-foreground">
                        {toast.message}
                    </p>
                    {toast.description && (
                        <p className="mt-0.5 text-xs leading-relaxed text-muted">
                            {toast.description}
                        </p>
                    )}
                </div>
                <button
                    type="button"
                    onClick={handleDismiss}
                    className="-mr-1 -mt-0.5 shrink-0 rounded-md p-1 text-subtle transition-colors hover:bg-surface-muted hover:text-foreground"
                    aria-label="Cerrar notificación"
                >
                    <svg viewBox="0 0 16 16" fill="currentColor" className="size-3.5">
                        <path d="M3.72 3.72a.75.75 0 011.06 0L8 6.94l3.22-3.22a.75.75 0 111.06 1.06L9.06 8l3.22 3.22a.75.75 0 11-1.06 1.06L8 9.06l-3.22 3.22a.75.75 0 01-1.06-1.06L6.94 8 3.72 4.78a.75.75 0 010-1.06z" />
                    </svg>
                </button>
            </div>

            <div className="h-0.5 bg-surface-muted">
                <div
                    className={cn("h-full transition-none", styles.bar)}
                    style={{ width: `${progress}%` }}
                />
            </div>
        </div>
    );
}

function ToastContainer({ toasts, dismiss }: { toasts: Toast[]; dismiss: (id: string) => void }) {
    return (
        <div className="pointer-events-none fixed inset-x-4 bottom-4 z-[9999] flex flex-col items-end gap-3 sm:inset-x-auto sm:bottom-6 sm:right-6">
            {toasts.map((toast) => (
                <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
            ))}
        </div>
    );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([]);
    const counter = useRef(0);

    const toast = useCallback((options: ToastOptions) => {
        // Los errores que llegan mientras la sesión se cierra (401 por la
        // revocación) no se muestran: ya hay una redirección a login.
        if (options.variant === "error" && isSessionEnding()) return;

        const id = `toast-${++counter.current}`;
        setToasts((prev) => [...prev, { ...options, id }]);
    }, []);

    const dismiss = useCallback((id: string) => {
        setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, []);

    return (
        <ToastContext.Provider value={{ toast, dismiss }}>
            {children}
            <ToastContainer toasts={toasts} dismiss={dismiss} />
        </ToastContext.Provider>
    );
}
