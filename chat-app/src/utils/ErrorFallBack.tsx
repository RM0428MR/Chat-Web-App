import { useEffect } from "react";
import { FallbackProps } from "react-error-boundary";
import "./ErrorFallBack.scss";
import { reportError } from "./reportError";

export const ErrorFallBack = ({ error, resetErrorBoundary }: FallbackProps) => {
    // ErrorBoundary が捕捉した時点で外部シンク (Sentry 等) に通知する。
    useEffect(() => {
        reportError(error, "ErrorFallBack");
    }, [error]);

    const handleReload = () => {
        if (typeof window !== "undefined") {
            window.location.reload();
        }
    };

    // react-error-boundary v6 以降は error の型が unknown のため narrow する。
    const errorMessage =
        error instanceof Error ? error.message : String(error);

    return (
        <div role="alert" className="errorFallback">
            <h2>予期しないエラーが発生しました</h2>
            <p>
                申し訳ありません。画面の表示中に問題が発生しました。
                再試行するか、ページを再読み込みしてください。
            </p>
            <details className="errorFallbackDetails">
                <summary>技術的な詳細</summary>
                <pre>{errorMessage}</pre>
            </details>
            <div className="errorFallbackActions">
                <button type="button" onClick={resetErrorBoundary}>
                    再試行
                </button>
                <button
                    type="button"
                    className="errorFallbackReload"
                    onClick={handleReload}
                >
                    ページを再読み込み
                </button>
            </div>
        </div>
    );
};
