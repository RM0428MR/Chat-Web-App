import { useCallback, useEffect, useState } from "react";

const DRAFT_PREFIX = "chat-draft-";

const useDraft = (channelId: string | null): [string, (v: string) => void] => {
    const key = channelId ? `${DRAFT_PREFIX}${channelId}` : null;

    const [value, setValue] = useState(() => {
        if (!key) return "";
        return localStorage.getItem(key) ?? "";
    });

    useEffect(() => {
        if (!key) {
            setValue("");
            return;
        }
        setValue(localStorage.getItem(key) ?? "");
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
