import { useEffect, useId, useRef, useCallback } from "react";
import "./Modal.scss";

type Props = {
    open: boolean;
    title: string;
    onClose: () => void;
    children: React.ReactNode;
    initialFocusRef?: React.RefObject<HTMLElement | null>;
    size?: "md" | "lg" | "xl";
};

const Modal = ({
    open,
    title,
    onClose,
    children,
    initialFocusRef,
    size = "md",
}: Props) => {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const previousFocusRef = useRef<HTMLElement | null>(null);
    const titleId = useId();

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (open) {
            if (!dialog.open) {
                previousFocusRef.current =
                    document.activeElement instanceof HTMLElement
                        ? document.activeElement
                        : null;
                dialog.showModal();
            }
            requestAnimationFrame(() => {
                initialFocusRef?.current?.focus();
            });
            return;
        }

        if (dialog.open) {
            dialog.close();
            previousFocusRef.current?.focus();
        }
    }, [initialFocusRef, open]);

    const handleKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            if (e.key === "Escape") {
                e.preventDefault();
                onClose();
            }
        },
        [onClose]
    );

    const handleBackdropClick = useCallback(
        (e: React.MouseEvent<HTMLDialogElement>) => {
            if (e.target === dialogRef.current) {
                onClose();
            }
        },
        [onClose]
    );

    const handleCancel = useCallback(
        (e: React.SyntheticEvent<HTMLDialogElement, Event>) => {
            e.preventDefault();
            onClose();
        },
        [onClose]
    );

    return (
        <dialog
            ref={dialogRef}
            className={size === "md" ? "modal" : `modal modal--${size}`}
            onKeyDown={handleKeyDown}
            onClick={handleBackdropClick}
            onCancel={handleCancel}
            aria-modal="true"
            aria-labelledby={titleId}
        >
            <div className="modalContent">
                <div className="modalHeader">
                    <h2 id={titleId}>{title}</h2>
                    <button
                        className="modalClose"
                        onClick={onClose}
                        aria-label="閉じる"
                        type="button"
                    >
                        ✕
                    </button>
                </div>
                <div className="modalBody">{children}</div>
            </div>
        </dialog>
    );
};

export default Modal;
