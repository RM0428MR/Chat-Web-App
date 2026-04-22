import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import {
    collection,
    onSnapshot,
    query,
    orderBy,
    limit,
    startAfter,
    getDocs,
    Timestamp,
    QueryDocumentSnapshot,
    DocumentData,
    type Query,
    type QueryConstraint,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAppSelector } from "../app/hooks";
import { MessageDocument } from "../Types";
import {
    reportError,
    reportListenerTermination,
} from "../utils/reportError";
import { type FirestorePath } from "../constants/firestorePaths";
import { toMessageDocument } from "../utils/parseMessage";

const PAGE_SIZE = 30;

/** createdAt が null のドキュメント用フォールバック */
const EPOCH_TIMESTAMP = new Timestamp(0, 0);

type UseSubCollectionResult = {
    subDocuments: MessageDocument[];
    loading: boolean;
    error: string | null;
    loadMore: () => void;
    hasMore: boolean;
    loadingMore: boolean;
};

/** createdAt を取得。null の場合は EPOCH_TIMESTAMP を返す */
function getCreatedAt(doc: MessageDocument): Timestamp {
    return doc.createdAt ?? EPOCH_TIMESTAMP;
}

/** PAGE_SIZE 件ずつ createdAt 降順でページングするクエリを構築する */
function buildMessagesQuery(
    collectionName: FirestorePath,
    channelId: string,
    subCollectionName: FirestorePath,
    cursor: QueryDocumentSnapshot<DocumentData> | null = null
): Query<DocumentData> {
    const collectionRef = collection(db, collectionName, channelId, subCollectionName);
    const constraints: QueryConstraint[] = [orderBy("createdAt", "desc")];
    if (cursor) {
        constraints.push(startAfter(cursor));
    }
    constraints.push(limit(PAGE_SIZE));
    return query(collectionRef, ...constraints);
}

export const useSubCollection = (
    collectionName: FirestorePath,
    subCollectionName: FirestorePath,
): UseSubCollectionResult => {
    const channelId = useAppSelector((state) => state.channel.channelId);
    const [latestMessages, setLatestMessages] = useState<MessageDocument[]>([]);
    const [olderMessages, setOlderMessages] = useState<MessageDocument[]>([]);
    const [loading, setLoading] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [hasMore, setHasMore] = useState(true);

    /** 最も古いドキュメントスナップショット（ページネーションカーソル用） */
    const oldestSnapshotRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
    /** リアルタイムリスナーで取得した生の QueryDocumentSnapshot を保持 */
    const latestRawSnapshotsRef = useRef<QueryDocumentSnapshot<DocumentData>[]>([]);

    // リアルタイムリスナー: 最新 PAGE_SIZE 件を監視
    useEffect(() => {
        setLatestMessages([]);
        setOlderMessages([]);
        setHasMore(true);
        setError(null);
        oldestSnapshotRef.current = null;
        latestRawSnapshotsRef.current = [];

        if (!channelId) {
            setLoading(false);
            return;
        }

        setLoading(true);

        const latestQuery = buildMessagesQuery(
            collectionName,
            channelId,
            subCollectionName
        );

        const unsubscribe = onSnapshot(
            latestQuery,
            (snapshot) => {
                latestRawSnapshotsRef.current = snapshot.docs;

                const results: MessageDocument[] = snapshot.docs.map((doc) =>
                    toMessageDocument(doc.id, doc.data())
                );

                // desc で取得しているので reverse して昇順にする
                results.reverse();
                setLatestMessages(results);

                // 最初のロード時にカーソルを設定
                if (!oldestSnapshotRef.current && snapshot.docs.length > 0) {
                    // desc 順なので最後のドキュメントが最も古い
                    oldestSnapshotRef.current = snapshot.docs.at(-1) ?? null;
                }

                // 取得件数が PAGE_SIZE 未満ならこれ以上古いメッセージはない
                if (snapshot.docs.length < PAGE_SIZE) {
                    setHasMore(false);
                }

                setLoading(false);
            },
            (err) => {
                const expected = reportListenerTermination(
                    err,
                    "useSubCollection.onSnapshot",
                    { channelId, collectionName, subCollectionName },
                );
                // permission-denied (チャンネル削除/除名後) はリストを空にして
                // 静かに終了。それ以外はユーザー向けエラーを表示する。
                if (expected) {
                    setLatestMessages([]);
                    oldestSnapshotRef.current = null;
                    latestRawSnapshotsRef.current = [];
                    setHasMore(false);
                } else {
                    setError(
                        "メッセージの取得に失敗しました。再読み込みしてください。",
                    );
                }
                setLoading(false);
            }
        );

        return unsubscribe;
    }, [collectionName, channelId, subCollectionName]);

    // 古いメッセージを追加読み込み
    const loadMore = useCallback(() => {
        if (!channelId || loadingMore || !hasMore) return;
        if (!oldestSnapshotRef.current) return;

        setLoadingMore(true);

        const olderQuery = buildMessagesQuery(
            collectionName,
            channelId,
            subCollectionName,
            oldestSnapshotRef.current
        );

        getDocs(olderQuery)
            .then((snapshot) => {
                if (snapshot.docs.length < PAGE_SIZE) {
                    setHasMore(false);
                }

                if (snapshot.docs.length > 0) {
                    oldestSnapshotRef.current = snapshot.docs.at(-1) ?? null;

                    const newMessages: MessageDocument[] = snapshot.docs.map(
                        (doc) => toMessageDocument(doc.id, doc.data())
                    );
                    // desc で取得しているので reverse して昇順にする
                    newMessages.reverse();

                    setOlderMessages((prev) => [...newMessages, ...prev]);
                }
            })
            .catch((err) => {
                reportError(err, "useSubCollection.loadMore", {
                    channelId,
                    collectionName,
                    subCollectionName,
                });
            })
            .finally(() => {
                setLoadingMore(false);
            });
    }, [channelId, collectionName, subCollectionName, loadingMore, hasMore]);

    // olderMessages + latestMessages を結合して重複排除・昇順ソート
    const subDocuments = useMemo(() => {
        const map = new Map<string, MessageDocument>();
        for (const msg of olderMessages) {
            map.set(msg.id, msg);
        }
        for (const msg of latestMessages) {
            map.set(msg.id, msg);
        }
        return Array.from(map.values()).sort((a, b) => {
            const aTime = getCreatedAt(a).toMillis();
            const bTime = getCreatedAt(b).toMillis();
            return aTime - bTime;
        });
    }, [olderMessages, latestMessages]);

    return { subDocuments, loading, error, loadMore, hasMore, loadingMore };
};
