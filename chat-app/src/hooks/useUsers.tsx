import { useEffect, useState } from "react";
import { collection, onSnapshot, query } from "firebase/firestore";
import { useAppSelector } from "../app/hooks";
import { db } from "../firebase";
import { UserDocument } from "../Types";

interface UseUsersResult {
    users: UserDocument[];
    loading: boolean;
    error: string | null;
}

const sortByDisplayName = (a: UserDocument, b: UserDocument) =>
    (a.displayName || a.id).localeCompare(b.displayName || b.id, "ja", {
        sensitivity: "base",
    });

const useUsers = (): UseUsersResult => {
    const currentUser = useAppSelector((state) => state.user.user);
    const [users, setUsers] = useState<UserDocument[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!currentUser) {
            setUsers([]);
            setLoading(false);
            return;
        }

        setLoading(true);
        setError(null);

        const usersQuery = query(collection(db, "users"));
        const unsubscribe = onSnapshot(
            usersQuery,
            (snapshot) => {
                const results = snapshot.docs
                    .map((userDoc) => {
                        const data = userDoc.data();
                        return {
                            id: userDoc.id,
                            displayName: String(data.displayName ?? ""),
                            photoUrl: typeof data.photoUrl === "string" ? data.photoUrl : null,
                            createdAt: data.createdAt ?? null,
                            updatedAt: data.updatedAt ?? null,
                        };
                    })
                    .filter((userDoc) => userDoc.id !== currentUser.uid)
                    .sort(sortByDisplayName);

                setUsers(results);
                setLoading(false);
            },
            (err) => {
                console.error('Firestore collection "users" の取得に失敗:', err);
                setError("ユーザー一覧の取得に失敗しました。");
                setLoading(false);
            }
        );

        return unsubscribe;
    }, [currentUser]);

    return { users, loading, error };
};

export default useUsers;
