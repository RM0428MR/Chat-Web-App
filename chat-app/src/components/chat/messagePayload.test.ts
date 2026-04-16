import { describe, expect, it } from "vitest";
import { Timestamp } from "firebase/firestore";
import { buildDeletedMessagePayload, buildEditedMessagePayload } from "./messagePayload";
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

    it("builds a full delete payload that preserves the message shape", () => {
        expect(buildDeletedMessagePayload(message, updatedAt)).toEqual({
            text: message.text,
            textFileUrl: message.textFileUrl,
            author: message.author,
            mentioned: message.mentioned,
            edited: message.edited,
            deleted: true,
            pinned: true,
            pinnedAt: createdAt,
            attachments: message.attachments,
            createdAt,
            updatedAt,
        });
    });
});
