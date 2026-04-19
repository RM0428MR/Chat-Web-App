import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";
import { useAppDispatch } from "../app/hooks";
import { addToast } from "../features/uiSlice";
import { reportError } from "../utils/reportError";

interface UseChannelMetaResult {
    memberMap: Record<string, boolean> | undefined;
    channelIsPublic: boolean;
}

/**
 * チャンネルドキュメントを購読し、メンバーマップと公開フラグを返す。
 * `channelId` が null のときはリセット値 (undefined / false) を返す。
 */
export default function useChannelMeta(
    channelId: string | null,
): UseChannelMetaResult {
    const dispatch = useAppDispatch();
    const [memberMap, setMemberMap] = useState<Record<string, boolean> | undefined>(
        undefined,
    );
    const [channelIsPublic, setChannelIsPublic] = useState(false);

    useEffect(() => {
        if (!channelId) {
            setMemberMap(undefined);
            setChannelIsPublic(false);
            return;
        }

        const channelRef = doc(db, "channels", channelId);
        return onSnapshot(
            channelRef,
            (snapshot) => {
                const data = snapshot.data();
                const next =
                    (data?.members as Record<string, boolean>) ?? undefined;
                setMemberMap((prev) => {
                    if (JSON.stringify(prev) === JSON.stringify(next)) {
                        return prev;
                    }
                    return next;
                });
                setChannelIsPublic(data?.isPublic === true);
            },
            (err) => {
                reportError(err, "useChannelMeta.onSnapshot", { channelId });
                setMemberMap(undefined);
                setChannelIsPublic(false);
                dispatch(
                    addToast({
                        kind: "error",
                        message: "チャンネル情報の取得に失敗しました。",
                    }),
                );
            },
        );
    }, [channelId, dispatch]);

    return { memberMap, channelIsPublic };
}
