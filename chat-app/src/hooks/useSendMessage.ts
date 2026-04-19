import { useCallback, useEffect, useRef, useState } from "react";
import {
    collection,
    doc,
    getDoc,
    serverTimestamp,
    setDoc,
    updateDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAppDispatch } from "../app/hooks";
import { addToast } from "../features/uiSlice";
import {
    humanizeFirebaseError,
    isNonRetryableFirebaseError,
    reportError,
} from "../utils/reportError";
import { FIRESTORE_PATHS } from "../constants/firestorePaths";
import { FALLBACK_DISPLAY_NAME } from "../utils/parseAuthor";
import type { Attachment, AuthUser, MessageDocument } from "../Types";

const MAX_RETRIES = 2;
const RETRY_BACKOFF_MS = 1000;

export type SendPayload = {
    text: string;
    replyTo?: MessageDocument["replyTo"];
    attachments: Attachment[];
    mentionedUids: string[];
};

type UseSendMessageArgs = {
    channelId: string | null;
    user: AuthUser | null;
    buildMessageTextData: (
        text: string,
    ) => Promise<{ text: string; textFileUrl?: string }>;
    onSuccess: () => void;
    onTypingClear: () => void;
};

type UseSendMessageResult = {
    send: (payload: SendPayload) => Promise<void>;
    retry: () => Promise<void>;
    sendError: string | null;
    retryPayload: SendPayload | null;
    clearState: () => void;
};

export function useSendMessage({
    channelId,
    user,
    buildMessageTextData,
    onSuccess,
    onTypingClear,
}: UseSendMessageArgs): UseSendMessageResult {
    const dispatch = useAppDispatch();
    const [sendError, setSendError] = useState<string | null>(null);
    const [retryPayload, setRetryPayload] = useState<SendPayload | null>(null);
    const abortRef = useRef<AbortController | null>(null);

    useEffect(
        () => () => {
            abortRef.current?.abort();
            abortRef.current = null;
        },
        [],
    );

    const clearState = useCallback(() => {
        setSendError(null);
        setRetryPayload(null);
        abortRef.current?.abort();
        abortRef.current = null;
    }, []);

    const doSend = useCallback(
        async (
            payload: SendPayload,
            retriesLeft: number,
            signal: AbortSignal,
        ): Promise<void> => {
            if (!channelId || !user) return;
            if (signal.aborted) return;

            const author = {
                uid: user.uid,
                displayName: user.displayName ?? FALLBACK_DISPLAY_NAME,
                photoUrl: user.photoUrl,
            };

            try {
                const { text: displayText, textFileUrl } =
                    await buildMessageTextData(payload.text);
                if (signal.aborted) return;

                const channelRef = doc(db, FIRESTORE_PATHS.CHANNELS, channelId);
                const messageRef = doc(
                    collection(db, FIRESTORE_PATHS.CHANNELS, channelId, FIRESTORE_PATHS.MESSAGES),
                );
                const channelSnapshot = await getDoc(channelRef);
                if (signal.aborted) return;

                const channelData = channelSnapshot.data() as
                    | {
                          isPublic?: boolean;
                          members?: Record<string, boolean>;
                      }
                    | undefined;
                const shouldJoinPublicChannel =
                    channelData?.isPublic === true &&
                    channelData.members?.[user.uid] !== true;

                const messageData: Record<string, unknown> = {
                    text: displayText,
                    author,
                    ...(payload.replyTo ? { replyTo: payload.replyTo } : {}),
                    mentioned: payload.mentionedUids,
                    edited: false,
                    deleted: false,
                    pinned: false,
                    pinnedAt: null,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                };

                if (textFileUrl) {
                    messageData.textFileUrl = textFileUrl;
                }
                if (payload.attachments.length > 0) {
                    messageData.attachments = payload.attachments;
                }

                // メンバー追加を先に確定させないと、メッセージ作成の
                // セキュリティルール (isChannelMember) が通らない
                if (shouldJoinPublicChannel) {
                    await setDoc(
                        channelRef,
                        { members: { [user.uid]: true } },
                        { merge: true },
                    );
                    if (signal.aborted) return;
                }

                await setDoc(messageRef, messageData);
                if (signal.aborted) return;
                onTypingClear();
                try {
                    await updateDoc(channelRef, {
                        lastMessageAt: serverTimestamp(),
                    });
                } catch (channelUpdateError) {
                    reportError(
                        channelUpdateError,
                        "useSendMessage.updateLastMessageAt",
                        { channelId, messageId: messageRef.id },
                    );
                }
                setSendError(null);
                setRetryPayload(null);
                onSuccess();
            } catch (err) {
                if (signal.aborted) return;
                reportError(err, "useSendMessage.doSend", {
                    channelId,
                    retriesLeft,
                    hasAttachments: payload.attachments.length > 0,
                    mentionCount: payload.mentionedUids.length,
                });
                const nonRetryable = isNonRetryableFirebaseError(err);
                if (retriesLeft > 0 && !nonRetryable) {
                    setSendError(`送信に失敗しました。リトライ中… (残り${retriesLeft}回)`);
                    await new Promise((r) => setTimeout(r, RETRY_BACKOFF_MS));
                    if (signal.aborted) return;
                    return doSend(payload, retriesLeft - 1, signal);
                }
                const message = humanizeFirebaseError(err);
                setSendError(
                    nonRetryable
                        ? message
                        : "送信に失敗しました。「再送信」ボタンで再試行できます。",
                );
                setRetryPayload(nonRetryable ? null : payload);
                dispatch(addToast({ kind: "error", message }));
            }
        },
        [channelId, user, buildMessageTextData, onSuccess, onTypingClear, dispatch],
    );

    const startSend = useCallback(
        async (payload: SendPayload): Promise<void> => {
            abortRef.current?.abort();
            const controller = new AbortController();
            abortRef.current = controller;
            await doSend(payload, MAX_RETRIES, controller.signal);
        },
        [doSend],
    );

    const retry = useCallback(async () => {
        if (!retryPayload) return;
        await startSend(retryPayload);
    }, [retryPayload, startSend]);

    return {
        send: startSend,
        retry,
        sendError,
        retryPayload,
        clearState,
    };
}
