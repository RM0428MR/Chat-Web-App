import { useEffect, useRef, useCallback, useState } from "react";
import { doc, setDoc, deleteDoc, collection, onSnapshot, Timestamp } from "firebase/firestore";
import { db } from "../firebase";
import { useAppSelector } from "../app/hooks";
import { reportError } from "../utils/reportError";

const TYPING_TIMEOUT = 3000;
const TYPING_DEBOUNCE = 2000;
const STALE_THRESHOLD = 10000;

interface TypingUser {
    uid: string;
    displayName: string;
}

export default function useTypingIndicator(channelId: string | null) {
    const user = useAppSelector((state) => state.user.user);
    const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
    const lastTypingRef = useRef<number>(0);
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    // Listen to typing subcollection
    useEffect(() => {
        if (!channelId) {
            setTypingUsers([]);
            return;
        }

        const typingRef = collection(db, "channels", channelId, "typing");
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
                reportError(err, "useTypingIndicator.onSnapshot", { channelId });
            },
        );

        return unsub;
    }, [channelId, user?.uid]);

    // channelId / user を ref で持ち、unmount cleanup が stale closure にならないようにする
    const channelIdRef = useRef(channelId);
    const userUidRef = useRef(user?.uid ?? null);
    useEffect(() => {
        channelIdRef.current = channelId;
    }, [channelId]);
    useEffect(() => {
        userUidRef.current = user?.uid ?? null;
    }, [user?.uid]);

    // Send typing status (debounced)
    const sendTyping = useCallback(() => {
        if (!channelId || !user) return;
        const now = Date.now();
        if (now - lastTypingRef.current < TYPING_DEBOUNCE) return;
        lastTypingRef.current = now;

        const typingDoc = doc(db, "channels", channelId, "typing", user.uid);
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

    // Clear typing status
    const clearTyping = useCallback(() => {
        const ch = channelIdRef.current;
        const uid = userUidRef.current;
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
            timeoutRef.current = undefined;
        }
        lastTypingRef.current = 0;
        if (!ch || !uid) return;
        const typingDoc = doc(db, "channels", ch, "typing", uid);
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
