import { useEffect } from "react";
import { useAppSelector, useAppDispatch } from "../../app/hooks";
import { removeToast } from "../../features/uiSlice";
import "./ToastContainer.scss";

const ToastContainer = () => {
    const toasts = useAppSelector((state) => state.ui.toasts);
    const dispatch = useAppDispatch();

    useEffect(() => {
        if (toasts.length === 0) return;
        const timers = toasts.map((toast) =>
            setTimeout(() => dispatch(removeToast(toast.id)), 5000)
        );
        return () => timers.forEach(clearTimeout);
    }, [toasts, dispatch]);

    if (toasts.length === 0) return null;

    return (
        <div className="toastContainer" role="status" aria-live="polite">
            {toasts.map((toast) => (
                <div key={toast.id} className={`toast toast--${toast.kind}`}>
                    <span>{toast.message}</span>
                    <button
                        className="toastDismiss"
                        onClick={() => dispatch(removeToast(toast.id))}
                        aria-label="通知を閉じる"
                        type="button"
                    >
                        ✕
                    </button>
                </div>
            ))}
        </div>
    );
};

export default ToastContainer;
