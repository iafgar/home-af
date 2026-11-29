import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { XIcon } from "./icons";

const SIZES = {
    sm: "max-w-md",
    md: "max-w-2xl",
    lg: "max-w-4xl",
    xl: "max-w-6xl",
} as const;

export function Modal({
    showModal,
    showCloseBtn = true,
    onClose,
    children,
    className,
    size = "md",
}: {
    showModal: boolean;
    showCloseBtn?: boolean;
    onClose: () => void;
    children: ReactNode;
    className?: string;
    size?: keyof typeof SIZES;
}) {
    useEffect(() => {
        if (!showModal) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [showModal, onClose]);

    if (!showModal) return null;

    return createPortal(
        <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/65 px-4 py-8 backdrop-blur-sm animate-fade-in"
            onMouseDown={onClose}
            role="presentation"
        >
            <div
                role="dialog"
                aria-modal="true"
                onMouseDown={(event) => event.stopPropagation()}
                className={cn(
                    "relative my-auto w-full overflow-hidden rounded-xl border border-border bg-surface shadow-2xl animate-scale-in",
                    SIZES[size],
                    className,
                )}
            >
                {showCloseBtn && (
                    <button
                        type="button"
                        onClick={onClose}
                        className="absolute right-3 top-3 z-10 inline-flex size-8 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white backdrop-blur transition-colors hover:bg-black/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                        aria-label="Cerrar"
                    >
                        <XIcon size={16} />
                    </button>
                )}
                {children}
            </div>
        </div>,
        document.body,
    );
}
