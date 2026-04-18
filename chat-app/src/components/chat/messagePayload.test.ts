import { describe, expect, it } from "vitest";
import { Timestamp } from "firebase/firestore";
import { buildDeletedMessagePayload, buildEditedMessagePayload, buildPinnedMessagePayload } from "./messagePayload";
import type { MessageDocument } from "../../Types";

const createdAt = new Timestamp(100, 0);
const updatedAt = new Timestamp(200, 0);

const message: MessageDocument = {
    id: "message-1",
    text: "original text",
    textFileUrl: "https://example.com/message.txt",
    author: {
        uid: "user-1",
        displayName: "User One",
        photoUrl: null,
    },
    mentioned: ["user-2"],
    edited: false,
    deleted: false,
    pinned: true,
    pinnedAt: createdAt,
    attachments: [
        {
            name: "note.txt",
            url: "https://example.com/note.txt",
            type: "text/plain",
            size: 32,
        },
    ],
    createdAt,
    updatedAt,
};

describe("messagePayload", () => {
    it("builds a full edit payload that preserves the message shape", () => {
        expect(
            buildEditedMessagePayload(
                message,
                { text: "updated text", textFileUrl: undefined },
                updatedAt,
                "DELETE_FIELD" as never
            )
        ).toEqual({
            text: "updated text",
            textFileUrl: "DELETE_FIELD",
            author: message.author,
            mentioned: message.mentioned,
            edited: true,
            deleted: false,
            pinned: true,
            pinnedAt: createdAt,
            attachments: message.attachments,
            createdAt,
            updatedAt,
        });
    });

    it("wipes text / attachments / textFileUrl when building the delete payload (GDPR)", () => {
        const payload = buildDeletedMessagePayload(message, updatedAt);
        expect(payload).toMatchObject({
            text: "",
            author: message.author,
            mentioned: message.mentioned,
            edited: message.edited,
            deleted: true,
            pinned: true,
            pinnedAt: createdAt,
            attachments: [],
            createdAt,
            updatedAt,
        });
        // textFileUrl は deleteField() センチネルが入る
        expect(payload.textFileUrl).toBeDefined();
    });

    it("builds a full pin payload that preserves the message shape", () => {
        const pinnedAt = new Timestamp(300, 0);
        expect(buildPinnedMessagePayload(message, true, pinnedAt, updatedAt)).toEqual({
            text: message.text,
            textFileUrl: message.textFileUrl,
            author: message.author,
            mentioned: message.mentioned,
            edited: message.edited,
            deleted: message.deleted,
            pinned: true,
            pinnedAt,
            attachments: message.attachments,
            createdAt,
            updatedAt,
        });
    });

    it("defaults pinned/pinnedAt for legacy messages without those fields", () => {
        const legacy = { ...message, pinned: undefined, pinnedAt: undefined } as unknown as MessageDocument;
        const editPayload = buildEditedMessagePayload(
            legacy,
            { text: "new text", textFileUrl: undefined },
            updatedAt
        );
        expect(editPayload.pinned).toBe(false);
        expect(editPayload.pinnedAt).toBeNull();

        const deletePayload = buildDeletedMessagePayload(legacy, updatedAt);
        expect(deletePayload.pinned).toBe(false);
        expect(deletePayload.pinnedAt).toBeNull();
    });
});
