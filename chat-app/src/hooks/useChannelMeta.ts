import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";
import { useAppDispatch } from "../app/hooks";
import { addToast } from "../features/uiSlice";
import { reportListenerTermination } from "../utils/reportError";
import { FIRESTORE_PATHS } from "../constants/firestorePaths";

type UseChannelMetaResult = {
    memberMap: Record<string, boolean> | undefined;
    channelIsPublic: boolean;
};

/**
 * memberMap の shallow 等価判定。JSON.stringify だとキー順序に依存し、
 * Firestore が順序を変えて返した際に誤って「変更あり」と判定されるため、
 * キー集合と値を明示的に比較する。
 */
const isSameMemberMap = (
    a: Record<string, boolean> | undefined,
    b: Record<string, boolean> | undefined,
): boolean => {
    if (a === b) return true;
    if (!a || !b) return false;
    const aKeys = Object.keys(a);
    const bKeys = Object.keys(b);
    if (aKeys.length !== bKeys.length) return false;
    return aKeys.every((k) => a[k] === b[k]);
};

/**
 * チャンネルドキュメントを購読し、メンバーマップと公開フラグを返す。
 * `channelId` が null のときはリセット値 (undefined / false) を返す。
 */
export function useChannelMeta(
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

        const channelRef = doc(db, FIRESTORE_PATHS.CHANNELS, channelId);
        return onSnapshot(
            channelRef,
            (snapshot) => {
                const data = snapshot.data();
                const next =
                    (data?.members as Record<string, boolean>) ?? undefined;
                setMemberMap((prev) =>
                    isSameMemberMap(prev, next) ? prev : next,
                );
                setChannelIsPublic(data?.isPublic === true);
            },
            (err) => {
                setMemberMap(undefined);
                setChannelIsPublic(false);
                // permission-denied はチャンネル削除/除名後の正常な終了なので
                // toast を出さない。それ以外は取得失敗として error-level 報告＋toast を出す。
                const expected = reportListenerTermination(
                    err,
                    "useChannelMeta.onSnapshot",
                    { channelId },
                );
                if (!expected) {
                    dispatch(
                        addToast({
                            kind: "error",
                            message: "チャンネル情報の取得に失敗しました。",
                        }),
                    );
                }
            },
        );
    }, [channelId, dispatch]);

    return { memberMap, channelIsPublic };
}
