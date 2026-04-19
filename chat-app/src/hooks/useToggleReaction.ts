import { useCallback } from "react";
import { arrayRemove, arrayUnion, doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { addToast } from "../features/uiSlice";
import { humanizeFirebaseError, reportError } from "../utils/reportError";
import { FIRESTORE_PATHS } from "../constants/firestorePaths";

export type ToggleReaction = (
    messageId: string,
    emoji: string,
    hasReacted: boolean,
) => Promise<void>;

/**
 * チャンネル単位で安定した toggleReaction ハンドラを返す。
 * ChatMessage を memo 化したまま親→子データフローを保てるよう
 * ref 不要な形でまとめてある。
 */
export const useToggleReaction = (channelId: string | null): ToggleReaction => {
    const user = useAppSelector((state) => state.user.user);
    const dispatch = useAppDispatch();

    return useCallback(
        async (messageId: string, emoji: string, hasReacted: boolean) => {
            if (!channelId || !user) return;

            const messageRef = doc(
                db,
                FIRESTORE_PATHS.CHANNELS,
                channelId,
                FIRESTORE_PATHS.MESSAGES,
                messageId,
            );

            try {
                await updateDoc(messageRef, {
                    [`reactions.${user.uid}`]: hasReacted
                        ? arrayRemove(emoji)
                        : arrayUnion(emoji),
                });
            } catch (err) {
                reportError(err, "useToggleReaction", {
                    channelId,
                    messageId,
                    emoji,
                    uid: user.uid,
                });
                dispatch(
                    addToast({
                        kind: "error",
                        message: humanizeFirebaseError(err),
                    }),
                );
            }
        },
        [channelId, user, dispatch],
    );
};
