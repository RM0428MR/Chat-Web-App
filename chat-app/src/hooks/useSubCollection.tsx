import { useEffect, useState } from "react";
import { collection, limitToLast, onSnapshot, orderBy, query, Timestamp } from "firebase/firestore";
import { db } from "../firebase";
import { useAppSelector } from "../app/hooks";
import { AuthUser, MessageDocument } from "../Types";

/** 無料枠での読み取り数を抑えるため、直近メッセージのみ取得する */
const MESSAGE_LIMIT = 50;

interface UseSubCollectionResult {
    subDocuments: MessageDocument[];
    loading: boolean;
    error: string | null;
}

const useSubCollection = (
    collectionName: string,
    subCollectionName: string
): UseSubCollectionResult => {
    const channelId = useAppSelector((state) => state.channel.channelId);
    const [subDocuments, setSubDocuments] = useState<MessageDocument[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!channelId) {
            setSubDocuments([]);
            setLoading(false);
            return;
        }

        setLoading(true);
        setError(null);

        const collectionRef = collection(db, collectionName, channelId, subCollectionName);
        const collectionQuery = query(
            collectionRef,
            orderBy("timestamp", "asc"),
            limitToLast(MESSAGE_LIMIT)
        );

        const unsubscribe = onSnapshot(
            collectionQuery,
            (snapshot) => {
                const results: MessageDocument[] = snapshot.docs.map((doc) => {
                    const data = doc.data() as {
                        timestamp?: Timestamp | null;
                        message?: string;
                        user?: AuthUser | null;
                    };

                    return {
                        id: doc.id,
                        timestamp: data.timestamp ?? null,
                        message: data.message ?? "",
                        user: data.user ?? null,
                    };
                });

                setSubDocuments(results);
                setLoading(false);
            },
            (err) => {
                console.error(`Firestore subcollection "${subCollectionName}" の取得に失敗:`, err);
                setError("メッセージの取得に失敗しました。再読み込みしてください。");
                setLoading(false);
            }
        );

        return unsubscribe;
    }, [collectionName, channelId, subCollectionName]);

    return { subDocuments, loading, error };
};

export default useSubCollection;
