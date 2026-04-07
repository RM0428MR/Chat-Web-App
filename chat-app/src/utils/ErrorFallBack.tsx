import { FallbackProps } from "react-error-boundary";
import "./ErrorFallBack.scss";

export const ErrorFallBack = ({ error, resetErrorBoundary }: FallbackProps) => {
    return (
        <div role="alert" className="errorFallback">
            <h2>エラーが発生しました</h2>
            <pre>{error.message}</pre>
            <button onClick={resetErrorBoundary}>再試行</button>
        </div>
    );
};
