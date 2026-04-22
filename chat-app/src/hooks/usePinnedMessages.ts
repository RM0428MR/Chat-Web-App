import { useEffect, useState } from "react";
import {
    collection,
    onSnapshot,
    query,
    where,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAppSelector } from "../app/hooks";
import { MessageDocument } from "../Types";
import { reportListenerTermination } from "../utils/reportError";
import { FIRESTORE_PATHS } from "../constants/firestorePaths";
import { toMessageDocument } from "../utils/parseMessage";

type UsePinnedMessagesResult = {
    pinnedMessages: MessageDocument[];
    loading: boolean;
};

export const usePinnedMessages = (): UsePinnedMessagesResult => {
    const channelId = useAppSelector((state) => state.channel.channelId);
    const [pinnedMessages, setPinnedMessages] = useState<MessageDocument[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!channelId) {
            setPinnedMessages([]);
            setLoading(false);
            return;
        }

        setLoading(true);

        const collectionRef = collection(
            db,
            FIRESTORE_PATHS.CHANNELS,
            channelId,
            FIRESTORE_PATHS.MESSAGES,
        );
        const pinnedQuery = query(
            collectionRef,
            where("pinned", "==", true)
        );

        const unsubscribe = onSnapshot(
            pinnedQuery,
            (snapshot) => {
                const results: MessageDocument[] = snapshot.docs.map((doc) =>
                    toMessageDocument(doc.id, doc.data()),
                );

                // pinnedAt 降順でソート（最新のピンが上）
                const sorted = results.sort((a, b) => {
                    const aTime = a.pinnedAt?.toMillis() ?? 0;
                    const bTime = b.pinnedAt?.toMillis() ?? 0;
                    return bTime - aTime;
                });

                setPinnedMessages(sorted);
                setLoading(false);
            },
            (err) => {
                const expected = reportListenerTermination(
                    err,
                    "usePinnedMessages.onSnapshot",
                    { channelId },
                );
                if (expected) {
                    setPinnedMessages([]);
                }
                setLoading(false);
            }
        );

        return unsubscribe;
    }, [channelId]);

    return { pinnedMessages, loading };
};
