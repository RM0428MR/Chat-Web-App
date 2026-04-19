import { useEffect, useState } from "react";
import { collection, onSnapshot, query } from "firebase/firestore";
import { db } from "../firebase";
import { useAppSelector } from "../app/hooks";
import { UserDocument } from "../Types";
import { reportError } from "../utils/reportError";
import { FIRESTORE_PATHS } from "../constants/firestorePaths";

type UseUserDirectoryResult = {
    documents: UserDocument[];
    loading: boolean;
    error: string | null;
};

const sortByDisplayName = (a: UserDocument, b: UserDocument) =>
    (a.displayName || a.id).localeCompare(b.displayName || b.id, "ja", {
        sensitivity: "base",
    });

export const useUserDirectory = (): UseUserDirectoryResult => {
    const [documents, setDocuments] = useState<UserDocument[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const user = useAppSelector((state) => state.user.user);

    useEffect(() => {
        if (!user) {
            setDocuments([]);
            setLoading(false);
            setError(null);
            return;
        }

        setLoading(true);
        setError(null);

        const collectionRef = collection(db, FIRESTORE_PATHS.PUBLIC_PROFILES);
        const collectionQuery = query(collectionRef);

        const unsubscribe = onSnapshot(
            collectionQuery,
            (querySnapshot) => {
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
                setDocuments(results);
                setLoading(false);
            },
            (err) => {
                reportError(err, "useUserDirectory.onSnapshot");
                setError("データの取得に失敗しました。再読み込みしてください。");
                setLoading(false);
            }
        );

        return unsubscribe;
    }, [user]);

    return { documents, loading, error };
};
