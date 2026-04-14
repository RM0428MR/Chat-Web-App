import { useEffect, useState } from "react";
import {
    collection,
    onSnapshot,
    query,
    where,
    orderBy,
    Timestamp,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAppSelector } from "../app/hooks";
import { Author, MessageDocument } from "../Types";

interface UsePinnedMessagesResult {
    pinnedMessages: MessageDocument[];
    loading: boolean;
}

const usePinnedMessages = (): UsePinnedMessagesResult => {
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
            "channels",
            channelId,
            "messages"
        );
        const pinnedQuery = query(
            collectionRef,
            where("pinned", "==", true)
        );

        const unsubscribe = onSnapshot(
            pinnedQuery,
            (snapshot) => {
                const results: MessageDocument[] = snapshot.docs.map((doc) => {
                    const data = doc.data() as {
                        createdAt?: Timestamp | null;
                        timestamp?: Timestamp | null;
                        updatedAt?: Timestamp | null;
                        pinnedAt?: Timestamp | null;
                        text?: string;
                        message?: string;
                        author?: Author | null;
                        user?: {
                            uid?: string;
                            displayName?: string;
                            photo?: string;
                            photoUrl?: string;
                        } | null;
                        mentioned?: string[];
                        edited?: boolean;
                        deleted?: boolean;
                        pinned?: boolean;
                    };

                    let author: Author;
                    if (data.author) {
                        author = data.author;
                    } else if (data.user) {
                        author = {
                            uid: data.user.uid ?? "",
                            displayName:
                                data.user.displayName ?? "不明なユーザー",
                            photoUrl:
                                data.user.photoUrl ?? data.user.photo ?? null,
                        };
                    } else {
                        author = {
                            uid: "",
                            displayName: "不明なユーザー",
                            photoUrl: null,
                        };
                    }

                    return {
                        id: doc.id,
                        text: data.text ?? data.message ?? "",
                        author,
                        mentioned: data.mentioned ?? [],
                        edited: data.edited ?? false,
                        deleted: data.deleted ?? false,
                        pinned: data.pinned ?? false,
                        pinnedAt: data.pinnedAt ?? null,
                        createdAt: data.createdAt ?? data.timestamp ?? null,
                        updatedAt: data.updatedAt ?? null,
                    };
                });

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
                console.error("ピン留めメッセージの取得に失敗:", err);
                setLoading(false);
            }
        );

        return unsubscribe;
    }, [channelId]);

    return { pinnedMessages, loading };
};

export default usePinnedMessages;
