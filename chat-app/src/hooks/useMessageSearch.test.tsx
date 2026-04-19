import { renderHook, act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useMessageSearch } from "./useMessageSearch";
import type { MessageDocument } from "../Types";

const buildMessage = (
    id: string,
    text: string,
    displayName: string,
    deleted = false
): MessageDocument => ({
    id,
    text,
    author: {
        uid: id,
        displayName,
        photoUrl: null,
    },
    mentioned: [],
    edited: false,
    deleted,
    createdAt: null,
    updatedAt: null,
});

describe("useMessageSearch", () => {
    it("filters loaded messages by text and author", async () => {
        const messages = [
            buildMessage("1", "hello world", "Alice"),
            buildMessage("2", "goodbye", "Bob"),
        ];

        const { result } = renderHook(() => useMessageSearch(messages));

        act(() => {
            result.current.setQuery("bob");
        });

        await waitFor(() => {
            expect(result.current.filteredMessages).toHaveLength(1);
        });

        expect(result.current.filteredMessages[0].id).toBe("2");
    });

    it("searches only the latest 300 loaded messages", async () => {
        const messages = Array.from({ length: 301 }, (_, index) =>
            buildMessage(
                String(index + 1),
                index === 0 ? "legacy target" : `message ${index + 1}`,
                `User ${index + 1}`
            )
        );

        const { result } = renderHook(() => useMessageSearch(messages));

        act(() => {
            result.current.setQuery("legacy target");
        });

        await waitFor(() => {
            expect(result.current.filteredMessages).toHaveLength(0);
        });
    });
});
