import { useEffect, useState } from "react";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { db } from "../firebase";
import { useAppSelector } from "../app/hooks";

export interface UserInfo {
    uid: string;
    displayName: string;
    photoUrl: string | null;
}

const useUsers = () => {
    const [users, setUsers] = useState<UserInfo[]>([]);
    const [loading, setLoading] = useState(true);
    const currentUser = useAppSelector((state) => state.user.user);

    useEffect(() => {
        if (!db) {
            setLoading(false);
            return;
        }

        const q = query(collection(db, "users"), orderBy("displayName"));
        const unsubscribe = onSnapshot(
            q,
            (snapshot) => {
                const userList: UserInfo[] = [];
                snapshot.forEach((doc) => {
                    const data = doc.data();
                    if (doc.id !== currentUser?.uid) {
                        userList.push({
                            uid: doc.id,
                            displayName: data.displayName ?? "不明なユーザー",
                            photoUrl: data.photoUrl ?? null,
                        });
                    }
                });
                setUsers(userList);
                setLoading(false);
            },
            (error) => {
                console.error("ユーザー一覧の取得に失敗:", error);
                setLoading(false);
            }
        );

        return () => unsubscribe();
    }, [currentUser?.uid]);

    return { users, loading };
};

export default useUsers;
