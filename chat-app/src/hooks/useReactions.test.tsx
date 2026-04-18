import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import useReactions from "./useReactions";

const updateDocMock = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const docMock = vi.hoisted(() => vi.fn((_, ...segments: string[]) => ({ path: segments.join("/") })));
const arrayUnionMock = vi.hoisted(() => vi.fn((v: string) => ({ __op: "union", v })));
const arrayRemoveMock = vi.hoisted(() => vi.fn((v: string) => ({ __op: "remove", v })));

vi.mock("firebase/firestore", () => ({
    doc: docMock,
    updateDoc: updateDocMock,
    arrayUnion: arrayUnionMock,
    arrayRemove: arrayRemoveMock,
}));

vi.mock("../firebase", () => ({ db: {} }));

const dispatchMock = vi.fn();
vi.mock("../app/hooks", () => ({
    useAppDispatch: () => dispatchMock,
    useAppSelector: (selector: (s: unknown) => unknown) =>
        selector({
            user: { user: { uid: "alice", displayName: "Alice", photoUrl: null } },
        }),
}));

vi.mock("../utils/reportError", () => ({
    humanizeFirebaseError: (err: unknown) => String(err),
    reportError: vi.fn(),
}));

describe("useReactions", () => {
    it("derives reactions grouped by emoji from the embedded map", () => {
        const { result } = renderHook(() =>
            useReactions("channel-1", "m1", {
                alice: ["👍", "❤️"],
                bob: ["👍"],
            }),
        );
        const byEmoji = Object.fromEntries(
            result.current.reactions.map((r) => [r.emoji, r.userIds]),
        );
        expect(byEmoji["👍"]).toEqual(["alice", "bob"]);
        expect(byEmoji["❤️"]).toEqual(["alice"]);
    });

    it("returns an empty list when messageReactions is undefined", () => {
        const { result } = renderHook(() =>
            useReactions("channel-1", "m1", undefined),
        );
        expect(result.current.reactions).toEqual([]);
    });

    it("toggles own reaction on via arrayUnion on the message doc", async () => {
        updateDocMock.mockClear();
        const { result } = renderHook(() =>
            useReactions("channel-1", "m1", undefined),
        );
        await act(async () => {
            await result.current.toggleReaction("🎉");
        });
        expect(updateDocMock).toHaveBeenCalledTimes(1);
        const [, payload] = updateDocMock.mock.calls[0]!;
        expect(payload).toEqual({
            "reactions.alice": { __op: "union", v: "🎉" },
        });
    });

    it("toggles own reaction off via arrayRemove when already present", async () => {
        updateDocMock.mockClear();
        const { result } = renderHook(() =>
            useReactions("channel-1", "m1", { alice: ["🎉"] }),
        );
        await act(async () => {
            await result.current.toggleReaction("🎉");
        });
        expect(updateDocMock).toHaveBeenCalledTimes(1);
        const [, payload] = updateDocMock.mock.calls[0]!;
        expect(payload).toEqual({
            "reactions.alice": { __op: "remove", v: "🎉" },
        });
    });

    it("is a no-op when channelId is null", async () => {
        updateDocMock.mockClear();
        const { result } = renderHook(() =>
            useReactions(null, "m1", undefined),
        );
        await act(async () => {
            await result.current.toggleReaction("🎉");
        });
        expect(updateDocMock).not.toHaveBeenCalled();
    });
});
