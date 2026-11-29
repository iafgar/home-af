import { useState, useEffect, useCallback, createContext, useContext, useRef } from "react";

type ToastVariant = "success" | "error" | "warning" | "info";

interface Toast {
    id: string;
    message: string;
    description?: string;
    variant: ToastVariant;
    duration?: number;
}

interface ToastContextValue {
    toast: (options: Omit<Toast, "id">) => void;
    dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
    const ctx = useContext(ToastContext);
    if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
    return ctx;
}

const icons: Record<ToastVariant, React.ReactNode> = {
    success: (
        <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
        </svg>
    ),
    error: (
        <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
        </svg>
    ),
    warning: (
        <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
            <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
        </svg>
    ),
    info: (
        <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z" clipRule="evenodd" />
        </svg>
    ),
};

const variantStyles: Record<ToastVariant, { container: string; icon: string; bar: string }> = {
    success: {
        container: "bg-zinc-900 border border-zinc-700/60 shadow-[0_0_0_1px_rgba(34,197,94,0.15)]",
        icon: "text-emerald-400",
        bar: "bg-emerald-400",
    },
    error: {
        container: "bg-zinc-900 border border-zinc-700/60 shadow-[0_0_0_1px_rgba(239,68,68,0.15)]",
        icon: "text-red-400",
        bar: "bg-red-400",
    },
    warning: {
        container: "bg-zinc-900 border border-zinc-700/60 shadow-[0_0_0_1px_rgba(234,179,8,0.15)]",
        icon: "text-amber-400",
        bar: "bg-amber-400",
    },
    info: {
        container: "bg-zinc-900 border border-zinc-700/60 shadow-[0_0_0_1px_rgba(96,165,250,0.15)]",
        icon: "text-blue-400",
        bar: "bg-blue-400",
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

    // Animate in
    useEffect(() => {
        requestAnimationFrame(() => setVisible(true));
    }, []);

    // Progress bar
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

    // Auto-dismiss
    useEffect(() => {
        const t = setTimeout(() => {
            setVisible(false);
            setTimeout(() => onDismiss(toast.id), 350);
        }, duration);
        return () => clearTimeout(t);
    }, [toast.id, duration, onDismiss]);

    const handleDismiss = () => {
        setVisible(false);
        setTimeout(() => onDismiss(toast.id), 350);
    };

    return (
        <div
            role="alert"
            aria-live="assertive"
            className={[
                "relative w-80 rounded-xl overflow-hidden pointer-events-auto",
                "transition-all duration-350 ease-[cubic-bezier(0.34,1.56,0.64,1)]",
                styles.container,
                visible
                    ? "opacity-100 translate-x-0 scale-100"
                    : "opacity-0 translate-x-8 scale-95",
            ].join(" ")}
        >
            {/* Content */}
            <div className="flex items-start gap-3 px-4 pt-4 pb-3">
                <span className={`mt-0.5 shrink-0 ${styles.icon}`}>{icons[toast.variant]}</span>
                <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-zinc-100 leading-snug font-mono tracking-tight">
                        {toast.message}
                    </p>
                    {toast.description && (
                        <p className="mt-0.5 text-xs text-zinc-400 leading-relaxed">
                            {toast.description}
                        </p>
                    )}
                </div>
                <button
                    onClick={handleDismiss}
                    className="shrink-0 -mr-1 -mt-0.5 p-1 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
                    aria-label="Cerrar"
                >
                    <svg viewBox="0 0 16 16" fill="currentColor" className="w-3.5 h-3.5">
                        <path d="M3.72 3.72a.75.75 0 011.06 0L8 6.94l3.22-3.22a.75.75 0 111.06 1.06L9.06 8l3.22 3.22a.75.75 0 11-1.06 1.06L8 9.06l-3.22 3.22a.75.75 0 01-1.06-1.06L6.94 8 3.72 4.78a.75.75 0 010-1.06z" />
                    </svg>
                </button>
            </div>

            {/* Progress bar */}
            <div className="h-0.5 bg-zinc-800">
                <div
                    className={`h-full ${styles.bar} transition-none`}
                    style={{ width: `${progress}%` }}
                />
            </div>
        </div>
    );
}

function ToastContainer({ toasts, dismiss }: { toasts: Toast[]; dismiss: (id: string) => void }) {
    return (
        <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-3 items-end pointer-events-none">
            {toasts.map((t) => (
                <ToastItem key={t.id} toast={t} onDismiss={dismiss} />
            ))}
        </div>
    );
}


export function ToastProvider({ children }: { children: React.ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([]);
    const counter = useRef(0);

    const toast = useCallback((options: Omit<Toast, "id">) => {
        const id = `toast-${++counter.current}`;
        setToasts((prev) => [...prev, { ...options, id }]);
    }, []);

    const dismiss = useCallback((id: string) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    return (
        <ToastContext.Provider value={{ toast, dismiss }}>
            {children}
            <ToastContainer toasts={toasts} dismiss={dismiss} />
        </ToastContext.Provider>
    );
}

// function Demo() {
//     const { toast } = useToast();

//     const examples: Array<Omit<Toast, "id">> = [
//         { variant: "success", message: "Cambios guardados", description: "Tu perfil fue actualizado correctamente." },
//         { variant: "error", message: "Error de red", description: "No se pudo conectar al servidor. Intenta de nuevo." },
//         { variant: "warning", message: "Sesión por expirar", description: "Tu sesión expira en 5 minutos." },
//         { variant: "info", message: "Nueva actualización", description: "La versión 2.4.0 ya está disponible." },
//     ];

//     const labels: Record<ToastVariant, string> = {
//         success: "Éxito",
//         error: "Error",
//         warning: "Advertencia",
//         info: "Info",
//     };

//     const buttonStyles: Record<ToastVariant, string> = {
//         success: "border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10",
//         error: "border-red-500/40 text-red-400 hover:bg-red-500/10",
//         warning: "border-amber-500/40 text-amber-400 hover:bg-amber-500/10",
//         info: "border-blue-500/40 text-blue-400 hover:bg-blue-500/10",
//     };

//     return (
//         <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center gap-10 p-8">
//             {/* Header */}
//             <div className="text-center">
//                 <h1 className="text-3xl font-mono font-bold text-zinc-100 tracking-tighter">
//                     toast<span className="text-zinc-500">()</span>
//                 </h1>
//                 <p className="mt-2 text-sm text-zinc-500 font-mono">
//                     Sistema de notificaciones · React + Tailwind + TypeScript
//                 </p>
//             </div>

//             {/* Buttons */}
//             <div className="grid grid-cols-2 gap-3">
//                 {examples.map((ex) => (
//                     <button
//                         key={ex.variant}
//                         onClick={() => toast(ex)}
//                         className={[
//                             "px-5 py-2.5 rounded-lg border text-sm font-mono font-semibold",
//                             "transition-all duration-150 active:scale-95",
//                             buttonStyles[ex.variant],
//                         ].join(" ")}
//                     >
//                         {labels[ex.variant]}
//                     </button>
//                 ))}
//             </div>

//             <p className="text-xs text-zinc-600 font-mono">
//                 Las notificaciones se desvanecen automáticamente en 4 s
//             </p>
//         </div>
//     );
// }

// export default function App() {
//     return (
//         <ToastProvider>
//             <Demo />
//         </ToastProvider>
//     );
// }