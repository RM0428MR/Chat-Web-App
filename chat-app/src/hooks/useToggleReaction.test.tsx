import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useToggleReaction } from "./useToggleReaction";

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

describe("useToggleReaction", () => {
    it("writes arrayUnion when hasReacted=false", async () => {
        updateDocMock.mockClear();
        const { result } = renderHook(() => useToggleReaction("channel-1"));
        await act(async () => {
            await result.current("m1", "🎉", false);
        });
        expect(updateDocMock).toHaveBeenCalledTimes(1);
        const [, payload] = updateDocMock.mock.calls[0]!;
        expect(payload).toEqual({
            "reactions.alice": { __op: "union", v: "🎉" },
        });
    });

    it("writes arrayRemove when hasReacted=true", async () => {
        updateDocMock.mockClear();
        const { result } = renderHook(() => useToggleReaction("channel-1"));
        await act(async () => {
            await result.current("m1", "🎉", true);
        });
        expect(updateDocMock).toHaveBeenCalledTimes(1);
        const [, payload] = updateDocMock.mock.calls[0]!;
        expect(payload).toEqual({
            "reactions.alice": { __op: "remove", v: "🎉" },
        });
    });

    it("is a no-op when channelId is null", async () => {
        updateDocMock.mockClear();
        const { result } = renderHook(() => useToggleReaction(null));
        await act(async () => {
            await result.current("m1", "🎉", false);
        });
        expect(updateDocMock).not.toHaveBeenCalled();
    });
});
