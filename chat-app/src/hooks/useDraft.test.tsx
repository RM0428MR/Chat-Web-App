import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useDraft } from "./useDraft";

const KEY = (id: string) => `chat-draft-${id}`;

describe("useDraft", () => {
    beforeEach(() => {
        localStorage.clear();
    });
    afterEach(() => {
        localStorage.clear();
    });

    it("returns an empty draft when channelId is null", () => {
        const { result } = renderHook(() => useDraft(null));
        expect(result.current[0]).toBe("");
    });

    it("hydrates from localStorage on first render", () => {
        localStorage.setItem(KEY("c1"), "hello");
        const { result } = renderHook(() => useDraft("c1"));
        expect(result.current[0]).toBe("hello");
    });

    it("persists a non-empty draft to localStorage", () => {
        const { result } = renderHook(() => useDraft("c1"));
        act(() => result.current[1]("in progress"));
        expect(result.current[0]).toBe("in progress");
        expect(localStorage.getItem(KEY("c1"))).toBe("in progress");
    });

    it("removes the entry when the draft becomes empty", () => {
        localStorage.setItem(KEY("c1"), "old");
        const { result } = renderHook(() => useDraft("c1"));
        act(() => result.current[1](""));
        expect(localStorage.getItem(KEY("c1"))).toBeNull();
    });

    it("swaps drafts when the channelId changes", () => {
        localStorage.setItem(KEY("a"), "from a");
        localStorage.setItem(KEY("b"), "from b");
        const { result, rerender } = renderHook(
            ({ id }: { id: string | null }) => useDraft(id),
            { initialProps: { id: "a" as string | null } },
        );
        expect(result.current[0]).toBe("from a");
        rerender({ id: "b" });
        expect(result.current[0]).toBe("from b");
        rerender({ id: null });
        expect(result.current[0]).toBe("");
    });

    it("does not touch localStorage when channelId is null", () => {
        const { result } = renderHook(() => useDraft(null));
        act(() => result.current[1]("orphan draft"));
        expect(localStorage.length).toBe(0);
    });
});
