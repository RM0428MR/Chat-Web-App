import { useCallback } from "react";
import {
    deleteField,
    doc,
    serverTimestamp,
    updateDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAppDispatch } from "../app/hooks";
import { addToast } from "../features/uiSlice";
import type { MessageDocument } from "../Types";
import {
    buildDeletedMessagePayload,
    buildEditedMessagePayload,
    buildPinnedMessagePayload,
} from "../components/chat/messagePayload";
import {
    humanizeFirebaseError,
    reportError,
} from "../utils/reportError";
import { FIRESTORE_PATHS } from "../constants/firestorePaths";

type UseMessageActionsArgs = {
    channelId: string | null;
    buildMessageTextData: (
        text: string,
    ) => Promise<{ text: string; textFileUrl?: string }>;
    findMessage: (id: string) => MessageDocument | undefined;
};

type UseMessageActionsResult = {
    editMessage: (message: MessageDocument, newText: string) => Promise<void>;
    deleteMessage: (message: MessageDocument) => Promise<void>;
    pinMessage: (messageId: string, pinned: boolean) => Promise<void>;
};

/**
 * メッセージの編集 / 削除 / ピン操作を集約する。
 *
 * - すべて Firestore `updateDoc` を発行し、失敗時は `reportError` + toast で可視化
 * - 送信本体 (`doSend`) とは独立しているので、retry 状態には触らない
 */
export function useMessageActions({
    channelId,
    buildMessageTextData,
    findMessage,
}: UseMessageActionsArgs): UseMessageActionsResult {
    const dispatch = useAppDispatch();

    const editMessage = useCallback(
        async (message: MessageDocument, newText: string) => {
            if (!channelId) return;
            try {
                const msgRef = doc(db, FIRESTORE_PATHS.CHANNELS, channelId, FIRESTORE_PATHS.MESSAGES, message.id);
                const { text, textFileUrl } = await buildMessageTextData(newText);
                await updateDoc(
                    msgRef,
                    buildEditedMessagePayload(
                        message,
                        { text, textFileUrl },
                        serverTimestamp(),
                        deleteField(),
                    ),
                );
            } catch (err) {
                reportError(err, "useMessageActions.editMessage", {
                    channelId,
                    messageId: message.id,
                });
                dispatch(
                    addToast({ kind: "error", message: humanizeFirebaseError(err) }),
                );
            }
        },
        [channelId, buildMessageTextData, dispatch],
    );

    const deleteMessage = useCallback(
        async (message: MessageDocument) => {
            if (!channelId) return;
            try {
                const msgRef = doc(db, FIRESTORE_PATHS.CHANNELS, channelId, FIRESTORE_PATHS.MESSAGES, message.id);
                await updateDoc(
                    msgRef,
                    buildDeletedMessagePayload(message, serverTimestamp()),
                );
            } catch (err) {
                reportError(err, "useMessageActions.deleteMessage", {
                    channelId,
                    messageId: message.id,
                });
                dispatch(
                    addToast({ kind: "error", message: humanizeFirebaseError(err) }),
                );
            }
        },
        [channelId, dispatch],
    );

    const pinMessage = useCallback(
        async (messageId: string, pinned: boolean) => {
            if (!channelId) return;
            const message = findMessage(messageId);
            if (!message) return;
            try {
                const msgRef = doc(db, FIRESTORE_PATHS.CHANNELS, channelId, FIRESTORE_PATHS.MESSAGES, messageId);
                await updateDoc(
                    msgRef,
                    buildPinnedMessagePayload(
                        message,
                        pinned,
                        pinned ? serverTimestamp() : null,
                        serverTimestamp(),
                    ),
                );
            } catch (err) {
                reportError(err, "useMessageActions.pinMessage", {
                    channelId,
                    messageId,
                    pinned,
                });
                dispatch(
                    addToast({ kind: "error", message: humanizeFirebaseError(err) }),
                );
            }
        },
        [channelId, findMessage, dispatch],
    );

    return { editMessage, deleteMessage, pinMessage };
}
