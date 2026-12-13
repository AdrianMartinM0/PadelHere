import React, { useEffect } from "react";

export interface ConfirmModalProps {
    isOpen: boolean;
    title: string;
    description: string;
    confirmLabel?: string;
    cancelLabel?: string;
    variant?: "danger" | "primary" | "warning";
    mode?: "confirm" | "alert";
    isLoading?: boolean;
    onConfirm: () => void | Promise<void>;
    onCancel: () => void;
}

const VARIANT_CLASSES: Record<NonNullable<ConfirmModalProps["variant"]>, string> = {
    danger: "bg-red-600 hover:bg-red-700 text-white focus:ring-red-500",
    primary: "bg-green-600 hover:bg-green-700 text-white focus:ring-green-500",
    warning: "bg-amber-600 hover:bg-amber-700 text-white focus:ring-amber-500",
};

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
    isOpen,
    title,
    description,
    confirmLabel = "Confirmar",
    cancelLabel = "Cancelar",
    variant = "primary",
    mode = "confirm",
    isLoading = false,
    onConfirm,
    onCancel,
}) => {
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !isLoading) {
                onCancel();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, isLoading, onCancel]);

    if (!isOpen) return null;

    const handleBackdropClick = () => {
        if (!isLoading) {
            onCancel();
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
            onClick={handleBackdropClick}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-modal-title"
            aria-describedby="confirm-modal-description"
        >
            <div
                className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-xl dark:border-gray-700 dark:bg-gray-800"
                onClick={(e) => e.stopPropagation()}
            >
                <h3
                    id="confirm-modal-title"
                    className="text-lg font-semibold text-gray-900 dark:text-white"
                >
                    {title}
                </h3>
                <p
                    id="confirm-modal-description"
                    className="mt-2 text-sm text-gray-600 dark:text-gray-300"
                >
                    {description}
                </p>

                <div className="mt-6 flex justify-end gap-3">
                    {mode === "confirm" && (
                        <button
                            type="button"
                            onClick={onCancel}
                            disabled={isLoading}
                            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
                        >
                            {cancelLabel}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => void onConfirm()}
                        disabled={isLoading}
                        className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]}`}
                    >
                        {isLoading ? "Procesando..." : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
};
