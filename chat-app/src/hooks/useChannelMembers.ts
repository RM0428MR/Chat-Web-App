import { useEffect, useState } from "react";
import {
    collection,
    onSnapshot,
    query,
    where,
    documentId,
} from "firebase/firestore";
import { db } from "../firebase";

export interface ChannelMember {
    uid: string;
    displayName: string;
    photoUrl: string | null;
}

interface UseChannelMembersResult {
    members: ChannelMember[];
    loading: boolean;
}

/**
 * Fetches user profiles for all members of a channel.
 * Listens in real-time so display names / avatars stay current.
 *
 * Firestore `in` queries are capped at 30 items, so we batch if needed.
 */
const useChannelMembers = (
    channelId: string | null,
    memberMap: Record<string, boolean> | undefined
): UseChannelMembersResult => {
    const [members, setMembers] = useState<ChannelMember[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!channelId || !memberMap) {
            setMembers([]);
            setLoading(false);
            return;
        }

        const uids = Object.keys(memberMap).filter((uid) => memberMap[uid]);
        if (uids.length === 0) {
            setMembers([]);
            setLoading(false);
            return;
        }

        setLoading(true);

        // Split UIDs into batches of 30 (Firestore `in` limit)
        const BATCH_SIZE = 30;
        const batches: string[][] = [];
        for (let i = 0; i < uids.length; i += BATCH_SIZE) {
            batches.push(uids.slice(i, i + BATCH_SIZE));
        }

        const usersRef = collection(db, "users");
        const accumulated = new Map<string, ChannelMember>();
        let resolved = 0;

        const unsubscribes = batches.map((batch) => {
            const q = query(usersRef, where(documentId(), "in", batch));
            return onSnapshot(
                q,
                (snapshot) => {
                    for (const doc of snapshot.docs) {
                        const data = doc.data() as {
                            displayName?: string;
                            photoUrl?: string | null;
                        };
                        accumulated.set(doc.id, {
                            uid: doc.id,
                            displayName: data.displayName ?? "不明なユーザー",
                            photoUrl: data.photoUrl ?? null,
                        });
                    }
                    resolved++;

                    if (resolved >= batches.length) {
                        // Sort alphabetically by display name
                        const sorted = Array.from(accumulated.values()).sort(
                            (a, b) => a.displayName.localeCompare(b.displayName)
                        );
                        setMembers(sorted);
                        setLoading(false);
                    }
                },
                (err) => {
                    console.error("メンバー情報の取得に失敗:", err);
                    setLoading(false);
                }
            );
        });

        return () => {
            for (const unsub of unsubscribes) {
                unsub();
            }
        };
    }, [channelId, memberMap]);

    return { members, loading };
};

export default useChannelMembers;
