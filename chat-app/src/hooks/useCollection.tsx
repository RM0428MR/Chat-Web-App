import { useEffect, useState } from "react";
import { collection, onSnapshot, query } from "firebase/firestore";
import { db } from "../firebase";
import { useAppSelector } from "../app/hooks";
import { ChannelDocument, UserDocument } from "../Types";

type CollectionName = "channels" | "users";

type CollectionDocuments<TName extends CollectionName> = TName extends "channels"
    ? ChannelDocument
    : UserDocument;

interface UseCollectionResult<TDocument> {
    documents: TDocument[];
    loading: boolean;
    error: string | null;
}

const sortByDisplayName = (a: UserDocument, b: UserDocument) =>
    (a.displayName || a.id).localeCompare(b.displayName || b.id, "ja", {
        sensitivity: "base",
    });

const useCollection = <TName extends CollectionName>(
    collectionName: TName
): UseCollectionResult<CollectionDocuments<TName>> => {
    const [documents, setDocuments] = useState<CollectionDocuments<TName>[]>([]);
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

        const collectionRef = collection(db, collectionName);
        const collectionQuery = query(collectionRef);

        const unsubscribe = onSnapshot(
            collectionQuery,
            (querySnapshot) => {
                if (collectionName === "channels") {
                    const results: ChannelDocument[] = [];

                    querySnapshot.docs.forEach((doc) => {
                        const data = doc.data();
                        const members = (data.members as Record<string, boolean>) ?? {};
                        const isPublic = data.isPublic === true;
                        const isMember = members[user.uid] === true;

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

                    const sorted = results
                        .filter((ch) => !ch.archived)
                        .sort((a, b) => {
                            const aTime = a.lastMessageAt?.toMillis() ?? a.createdAt?.toMillis() ?? 0;
                            const bTime = b.lastMessageAt?.toMillis() ?? b.createdAt?.toMillis() ?? 0;
                            return bTime - aTime;
                        });

                    setDocuments(sorted as CollectionDocuments<TName>[]);
                    setLoading(false);
                    return;
                }

                const results: UserDocument[] = querySnapshot.docs.map((doc) => {
                    const data = doc.data();
                    return {
                        id: doc.id,
                        displayName: String(data.displayName ?? ""),
                        photoUrl: typeof data.photoUrl === "string" ? data.photoUrl : null,
                        createdAt: data.createdAt ?? null,
                        updatedAt: data.updatedAt ?? null,
                    };
                });

                results.sort(sortByDisplayName);
                setDocuments(results as CollectionDocuments<TName>[]);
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
