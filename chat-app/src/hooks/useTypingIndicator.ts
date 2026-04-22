import { useEffect, useRef, useCallback, useState } from "react";
import { doc, setDoc, deleteDoc, collection, onSnapshot, Timestamp } from "firebase/firestore";
import { db } from "../firebase";
import { useAppSelector } from "../app/hooks";
import {
    reportError,
    reportListenerTermination,
} from "../utils/reportError";
import { FIRESTORE_PATHS } from "../constants/firestorePaths";

const TYPING_TIMEOUT = 3000;
const TYPING_DEBOUNCE = 2000;
const STALE_THRESHOLD = 10000;

export type TypingUser = {
    uid: string;
    displayName: string;
};

export function useTypingIndicator(channelId: string | null) {
    const user = useAppSelector((state) => state.user.user);
    const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
    const lastTypingRef = useRef<number>(0);
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    // clearTyping 内部で毎 render の最新値を読むための ref。
    // channelId / user を同じ ref に同期し、useEffect で個別更新する実装を廃止。
    const latestRef = useRef<{ channelId: string | null; uid: string | null }>({
        channelId,
        uid: user?.uid ?? null,
    });
    latestRef.current = { channelId, uid: user?.uid ?? null };

    // Listen to typing subcollection
    useEffect(() => {
        if (!channelId) {
            setTypingUsers([]);
            return;
        }

        const typingRef = collection(
            db,
            FIRESTORE_PATHS.CHANNELS,
            channelId,
            FIRESTORE_PATHS.TYPING,
        );
        const unsub = onSnapshot(
            typingRef,
            (snapshot) => {
                const now = Date.now();
                const users: TypingUser[] = [];
                snapshot.docs.forEach((d) => {
                    const data = d.data();
                    if (d.id === user?.uid) return;
                    const ts = data.timestamp as Timestamp;
                    if (ts && now - ts.toMillis() < STALE_THRESHOLD) {
                        users.push({ uid: d.id, displayName: data.displayName });
                    }
                });
                setTypingUsers(users);
            },
            (err) => {
                reportListenerTermination(err, "useTypingIndicator.onSnapshot", {
                    channelId,
                });
            },
        );

        return unsub;
    }, [channelId, user?.uid]);

    // Send typing status (debounced)
    const sendTyping = useCallback(() => {
        if (!channelId || !user) return;
        const now = Date.now();
        if (now - lastTypingRef.current < TYPING_DEBOUNCE) return;
        lastTypingRef.current = now;

        const typingDoc = doc(
            db,
            FIRESTORE_PATHS.CHANNELS,
            channelId,
            FIRESTORE_PATHS.TYPING,
            user.uid,
        );
        setDoc(typingDoc, {
            displayName: user.displayName ?? "不明",
            timestamp: Timestamp.now(),
        }).catch((err) => {
            reportError(err, "useTypingIndicator.setDoc", { channelId, uid: user.uid });
        });

        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => {
            deleteDoc(typingDoc).catch((err) => {
                reportError(err, "useTypingIndicator.autoDelete", { channelId, uid: user.uid });
            });
        }, TYPING_TIMEOUT);
    }, [channelId, user]);

    // Clear typing status — unmount / channel 切替で呼ばれるので latestRef を参照する。
    const clearTyping = useCallback(() => {
        const { channelId: ch, uid } = latestRef.current;
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
            timeoutRef.current = undefined;
        }
        lastTypingRef.current = 0;
        if (!ch || !uid) return;
        const typingDoc = doc(
            db,
            FIRESTORE_PATHS.CHANNELS,
            ch,
            FIRESTORE_PATHS.TYPING,
            uid,
        );
        deleteDoc(typingDoc).catch((err) => {
            reportError(err, "useTypingIndicator.clearTyping", { channelId: ch, uid });
        });
    }, []);

    // Cleanup on channel change or unmount — always clear pending timer
    useEffect(() => {
        return () => clearTyping();
    }, [clearTyping]);

    return { typingUsers, sendTyping, clearTyping };
}
