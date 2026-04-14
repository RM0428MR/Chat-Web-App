import { useEffect, useState } from "react";
import { collection, onSnapshot, query, Timestamp } from "firebase/firestore";
import { db } from "../firebase";
import { useAppSelector } from "../app/hooks";
import { Author, MessageDocument } from "../Types";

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
        // 旧データに createdAt がない (timestamp フィールド) 可能性があるため
        // orderBy なしで全件取得し、クライアント側でソート + 件数制限する
        const collectionQuery = query(collectionRef);

        const unsubscribe = onSnapshot(
            collectionQuery,
            (snapshot) => {
                const results: MessageDocument[] = snapshot.docs.map((doc) => {
                    const data = doc.data() as {
                        createdAt?: Timestamp | null;
                        timestamp?: Timestamp | null; // 旧フィールド名
                        updatedAt?: Timestamp | null;
                        text?: string;
                        message?: string; // 旧フィールド名との互換性
                        author?: Author | null;
                        user?: { uid?: string; displayName?: string; photo?: string; photoUrl?: string } | null; // 旧フォーマット互換
                        mentioned?: string[];
                        edited?: boolean;
                        deleted?: boolean;
                        pinned?: boolean;
                        pinnedAt?: Timestamp | null;
                    };

                    // 旧フォーマット(user)から新フォーマット(author)への互換変換
                    let author: Author;
                    if (data.author) {
                        author = data.author;
                    } else if (data.user) {
                        author = {
                            uid: data.user.uid ?? "",
                            displayName: data.user.displayName ?? "不明なユーザー",
                            photoUrl: data.user.photoUrl ?? data.user.photo ?? null,
                        };
                    } else {
                        author = { uid: "", displayName: "不明なユーザー", photoUrl: null };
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

                // createdAt 昇順でソートし、最新 MESSAGE_LIMIT 件に絞る
                const sorted = results.sort((a, b) => {
                    const aTime = a.createdAt?.toMillis() ?? 0;
                    const bTime = b.createdAt?.toMillis() ?? 0;
                    return aTime - bTime;
                });
                setSubDocuments(sorted.slice(-MESSAGE_LIMIT));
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
