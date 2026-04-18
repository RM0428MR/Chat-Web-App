import { useMemo, useCallback } from "react";
import { arrayRemove, arrayUnion, doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { addToast } from "../features/uiSlice";
import { humanizeFirebaseError, reportError } from "../utils/reportError";
import type { Reaction } from "../components/chat/ReactionBar";

interface UseReactionsResult {
    reactions: Reaction[];
    toggleReaction: (emoji: string) => void;
}

/**
 * メッセージドキュメントに埋め込まれた reactions (`{[uid]: emoji[]}`) を
 * ReactionBar 向けの `{emoji, userIds[]}[]` に変換し、toggle を提供する。
 * 個別 reactions サブコレクションを廃止することで N+1 リスナーを解消する。
 */
const useReactions = (
    channelId: string | null,
    messageId: string,
    messageReactions: Record<string, string[]> | undefined,
): UseReactionsResult => {
    const user = useAppSelector((state) => state.user.user);
    const dispatch = useAppDispatch();

    const reactions: Reaction[] = useMemo(() => {
        if (!messageReactions) return [];
        const byEmoji = new Map<string, string[]>();
        for (const [uid, emojis] of Object.entries(messageReactions)) {
            if (!Array.isArray(emojis)) continue;
            for (const emoji of emojis) {
                const list = byEmoji.get(emoji) ?? [];
                list.push(uid);
                byEmoji.set(emoji, list);
            }
        }
        return Array.from(byEmoji.entries()).map(([emoji, userIds]) => ({
            emoji,
            userIds,
        }));
    }, [messageReactions]);

    const toggleReaction = useCallback(
        async (emoji: string) => {
            if (!channelId || !user) return;

            const hasReacted = messageReactions?.[user.uid]?.includes(emoji) ?? false;
            const messageRef = doc(db, "channels", channelId, "messages", messageId);

            try {
                await updateDoc(messageRef, {
                    [`reactions.${user.uid}`]: hasReacted
                        ? arrayRemove(emoji)
                        : arrayUnion(emoji),
                });
            } catch (err) {
                reportError(err, "useReactions.toggleReaction", {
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
        [channelId, messageId, messageReactions, user, dispatch],
    );

    return { reactions, toggleReaction };
};

export default useReactions;
