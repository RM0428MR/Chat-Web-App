import { useEffect, useState } from "react";
import {
    collection,
    onSnapshot,
    query,
    where,
    type DocumentData,
    type QuerySnapshot,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAppSelector } from "../app/hooks";
import { ChannelDocument } from "../Types";
import { reportError } from "../utils/reportError";
import { FIRESTORE_PATHS } from "../constants/firestorePaths";

type UseChannelsResult = {
    documents: ChannelDocument[];
    loading: boolean;
    error: string | null;
};

const toChannelDocument = (
    id: string,
    data: Record<string, unknown>,
): ChannelDocument => ({
    id,
    channelName: String(data.channelName ?? ""),
    description: String(data.description ?? ""),
    createdBy: String(data.createdBy ?? ""),
    members: (data.members as Record<string, boolean>) ?? {},
    archived: data.archived === true,
    isPublic: data.isPublic === true,
    isDM: data.isDM === true,
    createdAt: (data.createdAt as ChannelDocument["createdAt"]) ?? null,
    lastMessageAt: (data.lastMessageAt as ChannelDocument["lastMessageAt"]) ?? null,
});

const sortChannels = (channels: ChannelDocument[]) =>
    channels
        .filter((channel) => !channel.archived)
        .sort((a, b) => {
            const aTime = a.lastMessageAt?.toMillis() ?? a.createdAt?.toMillis() ?? 0;
            const bTime = b.lastMessageAt?.toMillis() ?? b.createdAt?.toMillis() ?? 0;
            return bTime - aTime;
        });

export const useChannels = (): UseChannelsResult => {
    const [documents, setDocuments] = useState<ChannelDocument[]>([]);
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

        const collectionRef = collection(db, FIRESTORE_PATHS.CHANNELS);
        const publicQuery = query(collectionRef, where("isPublic", "==", true));
        const memberQuery = query(
            collectionRef,
            where(`members.${user.uid}`, "==", true)
        );
        const publicChannels = new Map<string, ChannelDocument>();
        const memberChannels = new Map<string, ChannelDocument>();
        const initialized = new Set<"public" | "member">();

        const commit = () => {
            const merged = new Map<string, ChannelDocument>(publicChannels);
            for (const [id, channel] of memberChannels.entries()) {
                merged.set(id, channel);
            }
            setDocuments(sortChannels(Array.from(merged.values())));
            if (initialized.size === 2) {
                setLoading(false);
            }
        };

        const applyChannelSnapshot = (
            source: "public" | "member",
            target: Map<string, ChannelDocument>,
        ) => {
            return (querySnapshot: QuerySnapshot<DocumentData>) => {
                target.clear();
                querySnapshot.docs.forEach((snapshotDoc) => {
                    target.set(
                        snapshotDoc.id,
                        toChannelDocument(
                            snapshotDoc.id,
                            snapshotDoc.data() as Record<string, unknown>,
                        )
                    );
                });
                initialized.add(source);
                commit();
            };
        };

        const handleChannelError =
            (source: "public" | "member") =>
            (err: unknown) => {
                reportError(err, "useChannels.onSnapshot", {
                    source,
                    uid: user.uid,
                });
                setError("チャンネル一覧の取得に失敗しました。再読み込みしてください。");
                setLoading(false);
            };

        const unsubscribePublic = onSnapshot(
            publicQuery,
            applyChannelSnapshot("public", publicChannels),
            handleChannelError("public")
        );
        const unsubscribeMember = onSnapshot(
            memberQuery,
            applyChannelSnapshot("member", memberChannels),
            handleChannelError("member")
        );

        return () => {
            unsubscribePublic();
            unsubscribeMember();
        };
    }, [user]);

    return { documents, loading, error };
};
