import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const setDocMock = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const deleteDocMock = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const onSnapshotMock = vi.hoisted(() => vi.fn(() => () => {}));
const docMock = vi.hoisted(() =>
    vi.fn((_db: unknown, ...segments: string[]) => ({ path: segments.join("/") })),
);
const collectionMock = vi.hoisted(() =>
    vi.fn((_db: unknown, ...segments: string[]) => ({ path: segments.join("/") })),
);
const timestampNowMock = vi.hoisted(() => vi.fn(() => ({ toMillis: () => 0 })));

vi.mock("firebase/firestore", () => ({
    doc: docMock,
    collection: collectionMock,
    setDoc: setDocMock,
    deleteDoc: deleteDocMock,
    onSnapshot: onSnapshotMock,
    Timestamp: { now: () => timestampNowMock() },
}));

vi.mock("../firebase", () => ({ db: {} }));

vi.mock("../app/hooks", () => ({
    useAppSelector: (selector: (s: unknown) => unknown) =>
        selector({
            user: { user: { uid: "alice", displayName: "Alice", photoUrl: null } },
        }),
}));

vi.mock("../utils/reportError", () => ({
    reportError: vi.fn(),
    reportListenerTermination: vi.fn().mockReturnValue(false),
}));

import { useTypingIndicator } from "./useTypingIndicator";

describe("useTypingIndicator", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        setDocMock.mockClear();
        deleteDocMock.mockClear();
        onSnapshotMock.mockClear();
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it("writes a typing doc when sendTyping is called", () => {
        const { result } = renderHook(() => useTypingIndicator("channel-1"));
        act(() => {
            result.current.sendTyping();
        });
        expect(setDocMock).toHaveBeenCalledTimes(1);
        const [ref, payload] = setDocMock.mock.calls[0]!;
        expect(ref).toMatchObject({ path: "channels/channel-1/typing/alice" });
        expect(payload).toMatchObject({ displayName: "Alice" });
    });

    it("debounces subsequent sendTyping calls within 2s", () => {
        const { result } = renderHook(() => useTypingIndicator("channel-1"));
        act(() => {
            result.current.sendTyping();
        });
        act(() => {
            result.current.sendTyping();
        });
        expect(setDocMock).toHaveBeenCalledTimes(1);
    });

    it("auto-deletes the typing doc after 3s", () => {
        const { result } = renderHook(() => useTypingIndicator("channel-1"));
        act(() => {
            result.current.sendTyping();
        });
        act(() => {
            vi.advanceTimersByTime(3000);
        });
        expect(deleteDocMock).toHaveBeenCalledTimes(1);
    });

    it("clearTyping deletes the typing doc and clears the pending timer", () => {
        const { result } = renderHook(() => useTypingIndicator("channel-1"));
        act(() => {
            result.current.sendTyping();
        });
        deleteDocMock.mockClear();
        act(() => {
            result.current.clearTyping();
        });
        expect(deleteDocMock).toHaveBeenCalledTimes(1);
        // pending auto-delete should have been cancelled (no further delete)
        act(() => {
            vi.advanceTimersByTime(3000);
        });
        expect(deleteDocMock).toHaveBeenCalledTimes(1);
    });

    it("is a no-op when channelId is null", () => {
        const { result } = renderHook(() => useTypingIndicator(null));
        act(() => {
            result.current.sendTyping();
        });
        expect(setDocMock).not.toHaveBeenCalled();
    });
});
