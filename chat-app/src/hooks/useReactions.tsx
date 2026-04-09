import { useEffect, useState, useCallback } from "react";
import {
    collection,
    doc,
    onSnapshot,
    setDoc,
    deleteDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAppSelector } from "../app/hooks";
import type { Reaction } from "../components/chat/ReactionBar";

interface UseReactionsResult {
    reactions: Reaction[];
    toggleReaction: (emoji: string) => void;
}

const useReactions = (channelId: string | null, messageId: string): UseReactionsResult => {
    const [reactionsMap, setReactionsMap] = useState<Map<string, string[]>>(new Map());
    const user = useAppSelector((state) => state.user.user);

    useEffect(() => {
        if (!channelId) return;

        const reactionsRef = collection(
            db,
            "channels",
            channelId,
            "messages",
            messageId,
            "reactions"
        );

        const unsubscribe = onSnapshot(reactionsRef, (snapshot) => {
            const map = new Map<string, string[]>();
            snapshot.docs.forEach((d) => {
                const data = d.data() as { emoji: string; uid: string };
                const existing = map.get(data.emoji) ?? [];
                existing.push(data.uid);
                map.set(data.emoji, existing);
            });
            setReactionsMap(map);
        });

        return unsubscribe;
    }, [channelId, messageId]);

    const toggleReaction = useCallback(
        async (emoji: string) => {
            if (!channelId || !user) return;

            const reactionDocId = `${user.uid}_${emoji}`;
            const reactionRef = doc(
                db,
                "channels",
                channelId,
                "messages",
                messageId,
                "reactions",
                reactionDocId
            );

            const currentUsers = reactionsMap.get(emoji) ?? [];
            const hasReacted = currentUsers.includes(user.uid);

            if (hasReacted) {
                await deleteDoc(reactionRef);
            } else {
                await setDoc(reactionRef, {
                    emoji,
                    uid: user.uid,
                    displayName: user.displayName,
                });
            }
        },
        [channelId, messageId, user, reactionsMap]
    );

    const reactions: Reaction[] = Array.from(reactionsMap.entries()).map(
        ([emoji, userIds]) => ({ emoji, userIds })
    );

    return { reactions, toggleReaction };
};

export default useReactions;
