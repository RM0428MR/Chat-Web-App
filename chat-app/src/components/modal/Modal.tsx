import { useEffect, useRef, useCallback } from "react";
import "./Modal.scss";

type Props = {
    open: boolean;
    title: string;
    onClose: () => void;
    children: React.ReactNode;
};

const Modal = ({ open, title, onClose, children }: Props) => {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const previousFocusRef = useRef<HTMLElement | null>(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (open) {
            previousFocusRef.current = document.activeElement as HTMLElement;
            dialog.showModal();
        } else {
            dialog.close();
            previousFocusRef.current?.focus();
        }
    }, [open]);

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

    if (!open) return null;

    return (
        <dialog
            ref={dialogRef}
            className="modal"
            onKeyDown={handleKeyDown}
            onClick={handleBackdropClick}
            aria-modal="true"
            aria-labelledby="modal-title"
        >
            <div className="modalContent">
                <div className="modalHeader">
                    <h2 id="modal-title">{title}</h2>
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
