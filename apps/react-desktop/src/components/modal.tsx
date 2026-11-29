import { useEffect, type ReactNode } from "react";

export function Modal({
    showModal, showCloseBtn = true,
    onClose,
    children, className,
}: {
    showModal: boolean, showCloseBtn?: boolean,
    onClose: { (): void },
    children: ReactNode, className?: string,
}) {
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && onClose) onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    if (!showModal) return <></>;

    return (
        <div
            className={`fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 backdrop-blur-sm py-8`}
            onClick={onClose}
        >
            <div
                className="relative bg-white rounded-md shadow-2xl max-w-2xl lg:max-w-[60%] w-full mx-4 my-auto"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Botón cerrar */}
                {showCloseBtn && (
                    <button
                        className="absolute top-3 right-3 z-10 bg-black/50 text-white rounded-full w-8 h-8 flex items-center justify-center hover:bg-black/70 transition-colors"
                        onClick={onClose}
                    >
                        ✕
                    </button>
                )}
                <div className={`${showCloseBtn ? "min-h-14" : ""} ${className}`}>
                    {children}
                </div>
            </div>
        </div>
    );
}