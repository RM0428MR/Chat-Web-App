import { act, renderHook } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { useMentionAutocomplete } from "./useMentionAutocomplete";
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
        expect(
            rendered.result.current.mentionSuggestions.map((u) => u.uid),
        ).toEqual(["u1", "u2"]);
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

        const uids = rendered.result.current.consumeMentionedUids("hi @Alice ");
        expect(uids).toEqual(["u1"]);
        // second consume returns empty (Map was cleared)
        expect(rendered.result.current.consumeMentionedUids("hi @Alice ")).toEqual([]);
    });

    it("filters out UIDs whose @displayName was deleted from the final text (REV-004)", () => {
        const { rendered, textareaRef, rerenderWithText } = makeSetup("hi @al");
        const textarea1 = buildTextarea("hi @al");
        (textareaRef as { current: HTMLTextAreaElement }).current = textarea1;

        // Select Alice — inputText becomes "hi @Alice ".
        act(() => rendered.result.current.detectMention(textarea1));
        act(() => rendered.result.current.selectMention(users[0]));

        // User continues typing "@bo" after the inserted mention.
        rerenderWithText("hi @Alice @bo");
        const textarea2 = buildTextarea("hi @Alice @bo");
        (textareaRef as { current: HTMLTextAreaElement }).current = textarea2;

        // Select Bob — inputText becomes "hi @Alice @Bob ".
        act(() => rendered.result.current.detectMention(textarea2));
        act(() => rendered.result.current.selectMention(users[2]));

        // Before hitting send the user deletes "@Alice " from the text.
        const finalText = "hi @Bob ";
        const uids = rendered.result.current.consumeMentionedUids(finalText);
        expect(uids).toEqual(["u3"]);
    });

    it("does not retain a prefix-colliding UID when the longer name is still present (REV-004)", () => {
        const aliUser: UserInfo = { uid: "u4", displayName: "Ali", photoUrl: null };
        const { rendered, textareaRef, rerenderWithText } = makeSetup("hi @al");

        // Select Alice first → inputText becomes "hi @Alice ".
        const textarea1 = buildTextarea("hi @al");
        (textareaRef as { current: HTMLTextAreaElement }).current = textarea1;
        act(() => rendered.result.current.detectMention(textarea1));
        act(() => rendered.result.current.selectMention(users[0]));

        // Select Ali right after — inputText becomes "hi @Alice @Ali ".
        rerenderWithText("hi @Alice @Al");
        const textarea2 = buildTextarea("hi @Alice @Al");
        (textareaRef as { current: HTMLTextAreaElement }).current = textarea2;
        act(() => rendered.result.current.detectMention(textarea2));
        act(() => rendered.result.current.selectMention(aliUser));

        // User deletes "@Ali " leaving only "hi @Alice ".
        // Naive substring check would still match "@Ali" inside "@Alice"
        // and wrongly retain Ali's uid.
        const uids = rendered.result.current.consumeMentionedUids("hi @Alice ");
        expect(uids).toEqual(["u1"]);
    });

    it("treats a token at end-of-string and email-like `a@Alice` correctly (REV-004)", () => {
        const { rendered, textareaRef } = makeSetup("@al");
        const textarea = buildTextarea("@al");
        (textareaRef as { current: HTMLTextAreaElement }).current = textarea;
        act(() => rendered.result.current.detectMention(textarea));
        act(() => rendered.result.current.selectMention(users[0]));

        // End-of-string is a valid boundary.
        expect(rendered.result.current.consumeMentionedUids("hey @Alice")).toEqual([
            "u1",
        ]);

        // Re-select for a second assertion (map was drained).
        act(() => rendered.result.current.detectMention(textarea));
        act(() => rendered.result.current.selectMention(users[0]));
        // `@` preceded by a non-whitespace character (e.g. email) is NOT a mention.
        expect(rendered.result.current.consumeMentionedUids("foo@Alice")).toEqual([]);
    });

    it("keeps mentions when punctuation is attached right after the name (REV3-001)", () => {
        const run = (finalText: string) => {
            const { rendered, textareaRef } = makeSetup("@al");
            const textarea = buildTextarea("@al");
            (textareaRef as { current: HTMLTextAreaElement }).current = textarea;
            act(() => rendered.result.current.detectMention(textarea));
            act(() => rendered.result.current.selectMention(users[0]));
            return rendered.result.current.consumeMentionedUids(finalText);
        };

        // Trailing ASCII punctuation should still be treated as a mention boundary.
        expect(run("hi @Alice,")).toEqual(["u1"]);
        expect(run("hi @Alice.")).toEqual(["u1"]);
        expect(run("hi @Alice!")).toEqual(["u1"]);
        // Full-width Japanese punctuation should also count as a boundary.
        expect(run("こんにちは @Alice。")).toEqual(["u1"]);
        expect(run("こんにちは @Alice、")).toEqual(["u1"]);
        // But a name character continuing the identifier (e.g. `@Alicee`) must NOT match.
        expect(run("hi @Alicee")).toEqual([]);
    });

    it("returns no UIDs when every selected mention was removed (REV-004)", () => {
        const { rendered, textareaRef } = makeSetup("@al");
        const textarea = buildTextarea("@al");
        (textareaRef as { current: HTMLTextAreaElement }).current = textarea;
        act(() => rendered.result.current.detectMention(textarea));
        act(() => rendered.result.current.selectMention(users[0]));

        // User cleared everything.
        expect(rendered.result.current.consumeMentionedUids("plain text")).toEqual([]);
        // And the map is drained.
        expect(rendered.result.current.consumeMentionedUids("@Alice")).toEqual([]);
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
