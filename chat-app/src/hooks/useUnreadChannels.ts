import { useEffect, useState } from "react";
import { collection, onSnapshot, Timestamp } from "firebase/firestore";
import { db } from "../firebase";
import { useAppSelector } from "../app/hooks";
import { ChannelDocument } from "../Types";

/**
 * Returns a Set of channel IDs that have unread messages.
 *
 * Compares each channel's `lastMessageAt` with the user's
 * `lastReadAt` stored in `/readState/{uid}/channels/{channelId}`.
 */
const useUnreadChannels = (channels: ChannelDocument[]): Set<string> => {
    const user = useAppSelector((state) => state.user.user);
    const currentChannelId = useAppSelector((state) => state.channel.channelId);
    const [readTimestamps, setReadTimestamps] = useState<Map<string, Timestamp>>(new Map());

    // Subscribe to readState subcollection
    useEffect(() => {
        if (!user) {
            setReadTimestamps(new Map());
            return;
        }

        const readStateRef = collection(db, "readState", user.uid, "channels");
        const unsubscribe = onSnapshot(
            readStateRef,
            (snapshot) => {
                const map = new Map<string, Timestamp>();
                snapshot.docs.forEach((doc) => {
                    const data = doc.data();
                    if (data.lastReadAt) {
                        map.set(doc.id, data.lastReadAt as Timestamp);
                    }
                });
                setReadTimestamps(map);
            },
            (err) => {
                console.error("readState の取得に失敗:", err);
            }
        );

        return unsubscribe;
    }, [user]);

    // Compute unread set
    const unreadChannels = new Set<string>();
    for (const channel of channels) {
        // The currently active channel is never shown as unread
        if (channel.id === currentChannelId) continue;

        const lastMessage = channel.lastMessageAt;
        if (!lastMessage) continue;

        const lastRead = readTimestamps.get(channel.id);
        if (!lastRead || lastMessage.toMillis() > lastRead.toMillis()) {
            unreadChannels.add(channel.id);
        }
    }

    return unreadChannels;
};

export default useUnreadChannels;
