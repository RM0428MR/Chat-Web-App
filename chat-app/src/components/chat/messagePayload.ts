import type { FieldValue, WithFieldValue } from "firebase/firestore";
import type { MessageDocument } from "../../Types";

type MessagePayloadFields = Pick<
    MessageDocument,
    | "text"
    | "author"
    | "mentioned"
    | "edited"
    | "deleted"
    | "pinned"
    | "pinnedAt"
    | "attachments"
    | "createdAt"
    | "updatedAt"
>;

type MessagePayload = WithFieldValue<
    MessagePayloadFields & { textFileUrl?: MessageDocument["textFileUrl"] | FieldValue }
>;
type UpdatedAtValue = MessagePayloadFields["updatedAt"] | FieldValue;
type TextFileValue = MessageDocument["textFileUrl"] | FieldValue;
type EditedTextValue = Pick<MessageDocument, "text" | "textFileUrl">;

export const buildEditedMessagePayload = (
    message: MessageDocument,
    nextText: EditedTextValue,
    updatedAt: UpdatedAtValue,
    clearedTextFileUrl?: TextFileValue
): MessagePayload => {
    const payload: MessagePayload = {
        text: nextText.text,
        author: message.author,
        mentioned: message.mentioned,
        edited: true,
        deleted: false,
        pinned: message.pinned ?? false,
        pinnedAt: message.pinnedAt ?? null,
        createdAt: message.createdAt,
        updatedAt,
    };

    if (message.attachments) {
        payload.attachments = message.attachments;
    }

    if (nextText.textFileUrl) {
        payload.textFileUrl = nextText.textFileUrl;
    } else if (message.textFileUrl) {
        payload.textFileUrl = clearedTextFileUrl ?? message.textFileUrl;
    }

    return payload;
};

export const buildDeletedMessagePayload = (
    message: MessageDocument,
    updatedAt: UpdatedAtValue
): MessagePayload => {
    const payload: MessagePayload = {
        text: message.text,
        author: message.author,
        mentioned: message.mentioned,
        edited: message.edited,
        deleted: true,
        pinned: message.pinned ?? false,
        pinnedAt: message.pinnedAt ?? null,
        createdAt: message.createdAt,
        updatedAt,
    };

    if (message.attachments) {
        payload.attachments = message.attachments;
    }

    if (message.textFileUrl) {
        payload.textFileUrl = message.textFileUrl;
    }

    return payload;
};

export const buildPinnedMessagePayload = (
    message: MessageDocument,
    pinned: boolean,
    pinnedAt: MessagePayloadFields["pinnedAt"] | FieldValue,
    updatedAt: UpdatedAtValue
): MessagePayload => {
    const payload: MessagePayload = {
        text: message.text,
        author: message.author,
        mentioned: message.mentioned,
        edited: message.edited,
        deleted: message.deleted,
        pinned,
        pinnedAt,
        createdAt: message.createdAt,
        updatedAt,
    };

    if (message.attachments) {
        payload.attachments = message.attachments;
    }

    if (message.textFileUrl) {
        payload.textFileUrl = message.textFileUrl;
    }

    return payload;
};
