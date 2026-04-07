import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";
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

    useEffect(() => {
        setLoading(true);
        setError(null);

        const unsubscribe = onSnapshot(
            collection(db, collectionName),
            (querySnapshot) => {
                const channelsResults: ChannelDocument[] = querySnapshot.docs.map((doc) => ({
                    id: doc.id,
                    channelName: String(doc.data().channelName ?? ""),
                }));
                setDocuments(channelsResults);
                setLoading(false);
            },
            (err) => {
                console.error(`Firestore collection "${collectionName}" の取得に失敗:`, err);
                setError("データの取得に失敗しました。再読み込みしてください。");
                setLoading(false);
            }
        );

        return unsubscribe;
    }, [collectionName]);

    return { documents, loading, error };
};

export default useCollection;
