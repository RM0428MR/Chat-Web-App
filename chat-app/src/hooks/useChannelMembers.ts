import { useEffect, useState } from "react";
import {
    collection,
    onSnapshot,
    query,
    where,
    documentId,
} from "firebase/firestore";
import { db } from "../firebase";
import { reportError } from "../utils/reportError";
import { FIRESTORE_PATHS } from "../constants/firestorePaths";
import { FALLBACK_DISPLAY_NAME } from "../utils/parseAuthor";
import type { UserDocument } from "../Types";

export type ChannelMember = {
    uid: string;
    displayName: string;
    photoUrl: string | null;
};

type UseChannelMembersResult = {
    members: ChannelMember[];
    loading: boolean;
    error: string | null;
};

/**
 * Fetches user profiles for all members of a channel.
 * Listens in real-time so display names / avatars stay current.
 *
 * Firestore `in` queries are capped at 30 items, so we batch if needed.
 */
export const useChannelMembers = (
    channelId: string | null,
    memberMap: Record<string, boolean> | undefined
): UseChannelMembersResult => {
    const [members, setMembers] = useState<ChannelMember[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!channelId || !memberMap) {
            setMembers([]);
            setLoading(false);
            setError(null);
            return;
        }

        const uids = Object.keys(memberMap).filter((uid) => memberMap[uid]);
        if (uids.length === 0) {
            setMembers([]);
            setLoading(false);
            setError(null);
            return;
        }

        setLoading(true);
        setError(null);

        const BATCH_SIZE = 30;
        const batches: string[][] = [];
        for (let i = 0; i < uids.length; i += BATCH_SIZE) {
            batches.push(uids.slice(i, i + BATCH_SIZE));
        }

        const usersRef = collection(db, FIRESTORE_PATHS.PUBLIC_PROFILES);
        const batchResults = new Map<number, Map<string, ChannelMember>>();
        const resolvedBatchIndexes = new Set<number>();

        const commit = () => {
            if (resolvedBatchIndexes.size < batches.length) {
                return;
            }

            const merged = new Map<string, ChannelMember>();
            for (const batchMap of batchResults.values()) {
                for (const [uid, member] of batchMap.entries()) {
                    merged.set(uid, member);
                }
            }

            const sorted = Array.from(merged.values()).sort(
                (a, b) => a.displayName.localeCompare(b.displayName)
            );
            setMembers(sorted);
            setLoading(false);
        };

        const unsubscribes = batches.map((batch, batchIndex) => {
            const q = query(usersRef, where(documentId(), "in", batch));
            return onSnapshot(
                q,
                (snapshot) => {
                    const nextBatchMembers = new Map<string, ChannelMember>();
                    for (const doc of snapshot.docs) {
                        const data = doc.data() as Partial<
                            Pick<UserDocument, "displayName" | "photoUrl">
                        >;
                        nextBatchMembers.set(doc.id, {
                            uid: doc.id,
                            displayName: data.displayName ?? FALLBACK_DISPLAY_NAME,
                            photoUrl: data.photoUrl ?? null,
                        });
                    }
                    batchResults.set(batchIndex, nextBatchMembers);
                    resolvedBatchIndexes.add(batchIndex);
                    commit();
                },
                (err) => {
                    reportError(err, "useChannelMembers.onSnapshot", {
                        channelId,
                        batchIndex,
                        batch,
                    });
                    batchResults.set(batchIndex, new Map());
                    resolvedBatchIndexes.add(batchIndex);
                    setError("一部のメンバー情報を取得できませんでした。");
                    commit();
                }
            );
        });

        return () => {
            for (const unsub of unsubscribes) {
                unsub();
            }
        };
    }, [channelId, memberMap]);

    return { members, loading, error };
};
