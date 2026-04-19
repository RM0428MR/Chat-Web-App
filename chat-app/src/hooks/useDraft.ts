import { useCallback, useEffect, useRef, useState } from "react";

const DRAFT_PREFIX = "chat-draft-";

const useDraft = (channelId: string | null): [string, (v: string) => void] => {
    const key = channelId ? `${DRAFT_PREFIX}${channelId}` : null;

    const [value, setValue] = useState(() => {
        if (!key) return "";
        return localStorage.getItem(key) ?? "";
    });

    // 初回レンダーの useState 初期化で localStorage を読み込み済みなので、
    // effect ではキーが切り替わったときだけ再ハイドレートする。
    const hydratedKeyRef = useRef(key);
    useEffect(() => {
        if (hydratedKeyRef.current === key) return;
        hydratedKeyRef.current = key;
        setValue(key ? localStorage.getItem(key) ?? "" : "");
    }, [key]);

    const setDraft = useCallback(
        (v: string) => {
            setValue(v);
            if (key) {
                if (v) {
                    localStorage.setItem(key, v);
                } else {
                    localStorage.removeItem(key);
                }
            }
        },
        [key]
    );

    return [value, setDraft];
};

export default useDraft;
