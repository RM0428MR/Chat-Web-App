import { useCallback } from "react";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import { useAppSelector } from "../app/hooks";

/**
 * Returns a function that marks a channel as read for the current user.
 *
 * Writes to `/readState/{uid}/channels/{channelId}` with `serverTimestamp()`.
 */
const useMarkAsRead = () => {
    const user = useAppSelector((state) => state.user.user);

    const markAsRead = useCallback(
        async (channelId: string | null) => {
            if (!user || !channelId) return;
            try {
                const readStateRef = doc(db, "readState", user.uid, "channels", channelId);
                await setDoc(readStateRef, { lastReadAt: serverTimestamp() });
            } catch (err) {
                console.error("既読状態の更新に失敗:", err);
            }
        },
        [user]
    );

    return markAsRead;
};

export default useMarkAsRead;
