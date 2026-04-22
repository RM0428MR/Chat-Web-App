import { useCallback, useState } from "react";

const DRAFT_PREFIX = "chat-draft-";

export const useDraft = (channelId: string | null): [string, (v: string) => void] => {
    const key = channelId ? `${DRAFT_PREFIX}${channelId}` : null;

    const [value, setValue] = useState(() => {
        if (!key) return "";
        return localStorage.getItem(key) ?? "";
    });
    // key が変わったら render 中に同期で再ハイドレートする。
    // useEffect で setValue する旧実装は "commit 後 → setValue → 次 render" の二段階となり、
    // その隙に入力された値が空文字で上書きされる race を生んでいた
    // (React 公式の "Storing information from previous renders" パターン)。
    const [hydratedKey, setHydratedKey] = useState(key);
    if (hydratedKey !== key) {
        setHydratedKey(key);
        setValue(key ? localStorage.getItem(key) ?? "" : "");
    }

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
