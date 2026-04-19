import { useEffect, useState } from "react";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { db } from "../firebase";
import { useAppSelector } from "../app/hooks";
import { reportError } from "../utils/reportError";
import { FIRESTORE_PATHS } from "../constants/firestorePaths";
import { FALLBACK_DISPLAY_NAME } from "../utils/parseAuthor";

export type UserInfo = {
    uid: string;
    displayName: string;
    photoUrl: string | null;
};

export const useUsers = () => {
    const [users, setUsers] = useState<UserInfo[]>([]);
    const [loading, setLoading] = useState(true);
    const currentUser = useAppSelector((state) => state.user.user);

    useEffect(() => {
        if (!db) {
            setLoading(false);
            return;
        }

        const q = query(
            collection(db, FIRESTORE_PATHS.PUBLIC_PROFILES),
            orderBy("displayName"),
        );
        const unsubscribe = onSnapshot(
            q,
            (snapshot) => {
                const userList: UserInfo[] = [];
                snapshot.forEach((doc) => {
                    const data = doc.data();
                    if (doc.id !== currentUser?.uid) {
                        userList.push({
                            uid: doc.id,
                            displayName: data.displayName ?? FALLBACK_DISPLAY_NAME,
                            photoUrl: data.photoUrl ?? null,
                        });
                    }
                });
                setUsers(userList);
                setLoading(false);
            },
            (error) => {
                reportError(error, "useUsers.onSnapshot", {
                    currentUserId: currentUser?.uid ?? null,
                });
                setLoading(false);
            }
        );

        return () => unsubscribe();
    }, [currentUser?.uid]);

    return { users, loading };
};
