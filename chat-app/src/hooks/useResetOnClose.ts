import { useEffect, useRef } from "react";

/**
 * open=false への遷移時に reset() を実行する。
 * reset は毎レンダー再作成されても最新のものが呼ばれる。
 */
export const useResetOnClose = (open: boolean, reset: () => void): void => {
    const resetRef = useRef(reset);
    resetRef.current = reset;

    useEffect(() => {
        if (!open) {
            resetRef.current();
        }
    }, [open]);
};
