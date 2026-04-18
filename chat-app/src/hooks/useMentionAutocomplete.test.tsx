import { act, renderHook } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import useMentionAutocomplete from "./useMentionAutocomplete";
import type { UserInfo } from "./useUsers";

const users: UserInfo[] = [
    { uid: "u1", displayName: "Alice", photoUrl: null },
    { uid: "u2", displayName: "alex", photoUrl: null },
    { uid: "u3", displayName: "Bob", photoUrl: null },
];

const buildTextarea = (value: string, cursor = value.length) => {
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.selectionStart = cursor;
    textarea.selectionEnd = cursor;
    return textarea;
};

const makeSetup = (initialText = "") => {
    const textareaRef = createRef<HTMLTextAreaElement>();
    let inputText = initialText;
    const setInputText = vi.fn((v: string) => {
        inputText = v;
    });
    const rendered = renderHook(
        ({ inputText }) =>
            useMentionAutocomplete({
                textareaRef,
                inputText,
                setInputText,
                users,
            }),
        { initialProps: { inputText } },
    );
    return {
        rendered,
        textareaRef,
        setInputText,
        getInputText: () => inputText,
        rerenderWithText: (text: string) => {
            inputText = text;
            rendered.rerender({ inputText: text });
        },
    };
};

describe("useMentionAutocomplete", () => {
    it("detects `@query` after whitespace and shows suggestions", () => {
        const { rendered } = makeSetup("hello @al");
        const textarea = buildTextarea("hello @al");
        act(() => rendered.result.current.detectMention(textarea));
        expect(rendered.result.current.mentionVisible).toBe(true);
        expect(rendered.result.current.mentionQuery).toBe("al");
        const filtered = rendered.result.current.getFilteredUsers();
        expect(filtered.map((u) => u.uid)).toEqual(["u1", "u2"]);
    });

    it("hides when `@` is preceded by a non-whitespace char (e.g. email)", () => {
        const { rendered } = makeSetup("a@b");
        const textarea = buildTextarea("a@b");
        act(() => rendered.result.current.detectMention(textarea));
        expect(rendered.result.current.mentionVisible).toBe(false);
    });

    it("hides when the partial contains a space (mention already closed)", () => {
        const { rendered } = makeSetup("@al ice");
        const textarea = buildTextarea("@al ice");
        act(() => rendered.result.current.detectMention(textarea));
        expect(rendered.result.current.mentionVisible).toBe(false);
    });

    it("selectMention inserts `@displayName ` and records uid", () => {
        const { rendered, textareaRef, setInputText } = makeSetup("hi @al");
        const textarea = buildTextarea("hi @al");
        (textareaRef as { current: HTMLTextAreaElement }).current = textarea;

        act(() => rendered.result.current.detectMention(textarea));
        act(() => rendered.result.current.selectMention(users[0]));

        expect(setInputText).toHaveBeenCalledWith("hi @Alice ");
        expect(rendered.result.current.mentionVisible).toBe(false);

        const uids = rendered.result.current.consumeMentionedUids();
        expect(uids).toEqual(["u1"]);
        // second consume returns empty (Set was cleared)
        expect(rendered.result.current.consumeMentionedUids()).toEqual([]);
    });

    it("handleKeyDown cycles index on ArrowDown / ArrowUp", () => {
        const { rendered } = makeSetup("@a");
        const textarea = buildTextarea("@a");
        act(() => rendered.result.current.detectMention(textarea));

        const press = (key: string) => {
            const e = {
                key,
                preventDefault: vi.fn(),
            } as unknown as React.KeyboardEvent<HTMLTextAreaElement>;
            let consumed = false;
            act(() => {
                consumed = rendered.result.current.handleKeyDown(e, false);
            });
            return consumed;
        };

        expect(press("ArrowDown")).toBe(true);
        expect(rendered.result.current.mentionIndex).toBe(1);
        expect(press("ArrowDown")).toBe(true);
        expect(rendered.result.current.mentionIndex).toBe(0); // wraps (2 alex filtered)
        expect(press("ArrowUp")).toBe(true);
        expect(rendered.result.current.mentionIndex).toBe(1);
    });

    it("handleKeyDown closes on Escape and returns true", () => {
        const { rendered } = makeSetup("@a");
        const textarea = buildTextarea("@a");
        act(() => rendered.result.current.detectMention(textarea));
        const e = {
            key: "Escape",
            preventDefault: vi.fn(),
        } as unknown as React.KeyboardEvent<HTMLTextAreaElement>;
        let consumed = false;
        act(() => {
            consumed = rendered.result.current.handleKeyDown(e, false);
        });
        expect(consumed).toBe(true);
        expect(rendered.result.current.mentionVisible).toBe(false);
    });

    it("handleKeyDown is a no-op while IME composing", () => {
        const { rendered } = makeSetup("@a");
        const textarea = buildTextarea("@a");
        act(() => rendered.result.current.detectMention(textarea));
        const e = {
            key: "Enter",
            preventDefault: vi.fn(),
        } as unknown as React.KeyboardEvent<HTMLTextAreaElement>;
        let consumed = false;
        act(() => {
            consumed = rendered.result.current.handleKeyDown(e, true);
        });
        expect(consumed).toBe(false);
    });
});
