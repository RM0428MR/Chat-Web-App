import { useEffect, useState } from "react";
import { collection, onSnapshot, query } from "firebase/firestore";
import { db } from "../firebase";
import { useAppSelector } from "../app/hooks";
import { ChannelDocument } from "../Types";

interface UseCollectionResult {
    documents: ChannelDocument[];
    loading: boolean;
    error: string | null;
}

const useCollection = (collectionName: string): UseCollectionResult => {
    const [documents, setDocuments] = useState<ChannelDocument[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const user = useAppSelector((state) => state.user.user);

    useEffect(() => {
        if (!user) {
            setDocuments([]);
            setLoading(false);
            return;
        }

        setLoading(true);
        setError(null);

        // メンバーシップフィルタ: 自分が members に含まれる or isPublic なチャネル
        // Firestore Rules はフィルタではないため、認証済みユーザーに全件読み取りを許可し
        // クライアント側でフィルタする (Spark プラン MAU 数十人規模では問題ない)
        const collectionRef = collection(db, collectionName);
        // 旧データに orderBy 対象フィールドがない可能性があるため
        // ソートなしで取得し、クライアント側でソートする
        const collectionQuery = query(collectionRef);

        const unsubscribe = onSnapshot(
            collectionQuery,
            (querySnapshot) => {
                const results: ChannelDocument[] = [];
                querySnapshot.docs.forEach((doc) => {
                    const data = doc.data();
                    const members = (data.members as Record<string, boolean>) ?? {};
                    const isPublic = data.isPublic === true;
                    const isMember = members[user.uid] === true;

                    // メンバーまたは公開チャンネルのみ表示
                    if (isMember || isPublic) {
                        results.push({
                            id: doc.id,
                            channelName: String(data.channelName ?? ""),
                            description: String(data.description ?? ""),
                            createdBy: String(data.createdBy ?? ""),
                            members,
                            archived: data.archived === true,
                            isPublic,
                            isDM: data.isDM === true,
                            createdAt: data.createdAt ?? null,
                            lastMessageAt: data.lastMessageAt ?? null,
                        });
                    }
                });
                // lastMessageAt 降順 → createdAt 降順でソート (旧データも対応)
                const sorted = results
                    .filter((ch) => !ch.archived)
                    .sort((a, b) => {
                        const aTime = a.lastMessageAt?.toMillis() ?? a.createdAt?.toMillis() ?? 0;
                        const bTime = b.lastMessageAt?.toMillis() ?? b.createdAt?.toMillis() ?? 0;
                        return bTime - aTime;
                    });
                setDocuments(sorted);
                setLoading(false);
            },
            (err) => {
                console.error(`Firestore collection "${collectionName}" の取得に失敗:`, err);
                setError("データの取得に失敗しました。再読み込みしてください。");
                setLoading(false);
            }
        );

        return unsubscribe;
    }, [collectionName, user]);

    return { documents, loading, error };
};

export default useCollection;
