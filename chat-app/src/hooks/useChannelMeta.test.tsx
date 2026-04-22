import { renderHook, waitFor, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DocumentData, DocumentSnapshot } from "firebase/firestore";

type SnapshotObserver = (snapshot: DocumentSnapshot<DocumentData>) => void;
type ErrorObserver = (err: unknown) => void;

const docMock = vi.hoisted(() =>
    vi.fn((_db: unknown, ...segments: string[]) => ({
        path: segments.join("/"),
    }))
);
const onSnapshotMock = vi.hoisted(() => vi.fn());
const dispatchMock = vi.hoisted(() => vi.fn());

vi.mock("firebase/firestore", () => ({
    doc: docMock,
    onSnapshot: onSnapshotMock,
}));

vi.mock("../firebase", () => ({ db: {} }));

vi.mock("../app/hooks", () => ({
    useAppDispatch: () => dispatchMock,
}));

vi.mock("../utils/reportError", () => ({
    reportError: vi.fn(),
    reportListenerTermination: vi.fn().mockReturnValue(false),
}));

vi.mock("../features/uiSlice", () => ({
    addToast: (payload: unknown) => ({ type: "ui/addToast", payload }),
}));

import { useChannelMeta } from "./useChannelMeta";

const buildSnapshot = (data: Record<string, unknown> | undefined): DocumentSnapshot<DocumentData> =>
    ({
        data: () => data,
    }) as unknown as DocumentSnapshot<DocumentData>;

describe("useChannelMeta", () => {
    beforeEach(() => {
        docMock.mockClear();
        onSnapshotMock.mockReset();
        dispatchMock.mockReset();
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it("returns reset values when channelId is null", () => {
        const { result } = renderHook(() => useChannelMeta(null));
        expect(result.current.memberMap).toBeUndefined();
        expect(result.current.channelIsPublic).toBe(false);
        expect(onSnapshotMock).not.toHaveBeenCalled();
    });

    it("exposes memberMap and isPublic from the channel snapshot", async () => {
        onSnapshotMock.mockImplementation((_ref, next: SnapshotObserver) => {
            next(buildSnapshot({ members: { u1: true, u2: true }, isPublic: true }));
            return () => {};
        });

        const { result } = renderHook(() => useChannelMeta("channel-1"));

        await waitFor(() => {
            expect(result.current.memberMap).toEqual({ u1: true, u2: true });
        });
        expect(result.current.channelIsPublic).toBe(true);
    });

    it("keeps the same memberMap reference when successive snapshots are structurally equal", async () => {
        let observer: SnapshotObserver | null = null;
        onSnapshotMock.mockImplementation((_ref, next: SnapshotObserver) => {
            observer = next;
            return () => {};
        });

        const { result } = renderHook(() => useChannelMeta("channel-1"));

        act(() => {
            observer?.(buildSnapshot({ members: { u1: true }, isPublic: false }));
        });
        await waitFor(() => {
            expect(result.current.memberMap).toEqual({ u1: true });
        });
        const firstRef = result.current.memberMap;

        act(() => {
            observer?.(buildSnapshot({ members: { u1: true }, isPublic: false }));
        });
        // Structurally equal → reference must be preserved to avoid downstream re-subscription loops.
        expect(result.current.memberMap).toBe(firstRef);
    });

    it("keeps the memberMap reference when only key order differs", async () => {
        let observer: SnapshotObserver | null = null;
        onSnapshotMock.mockImplementation((_ref, next: SnapshotObserver) => {
            observer = next;
            return () => {};
        });

        const { result } = renderHook(() => useChannelMeta("channel-1"));

        act(() => {
            observer?.(
                buildSnapshot({
                    members: { u1: true, u2: true },
                    isPublic: false,
                }),
            );
        });
        await waitFor(() => {
            expect(result.current.memberMap).toEqual({ u1: true, u2: true });
        });
        const firstRef = result.current.memberMap;

        act(() => {
            // Same members, reversed insertion order — JSON.stringify would
            // have reported this as a change.
            observer?.(
                buildSnapshot({
                    members: { u2: true, u1: true },
                    isPublic: false,
                }),
            );
        });
        expect(result.current.memberMap).toBe(firstRef);
    });

    it("swaps the memberMap reference when membership actually changes", async () => {
        let observer: SnapshotObserver | null = null;
        onSnapshotMock.mockImplementation((_ref, next: SnapshotObserver) => {
            observer = next;
            return () => {};
        });

        const { result } = renderHook(() => useChannelMeta("channel-1"));

        act(() => {
            observer?.(buildSnapshot({ members: { u1: true }, isPublic: false }));
        });
        await waitFor(() => {
            expect(result.current.memberMap).toEqual({ u1: true });
        });
        const firstRef = result.current.memberMap;

        act(() => {
            observer?.(buildSnapshot({ members: { u1: true, u2: true }, isPublic: false }));
        });
        await waitFor(() => {
            expect(result.current.memberMap).toEqual({ u1: true, u2: true });
        });
        expect(result.current.memberMap).not.toBe(firstRef);
    });

    it("dispatches a toast and resets state when the listener errors", async () => {
        onSnapshotMock.mockImplementation(
            (_ref, _next: SnapshotObserver, error: ErrorObserver) => {
                error(new Error("boom"));
                return () => {};
            }
        );

        const { result } = renderHook(() => useChannelMeta("channel-1"));

        await waitFor(() => {
            expect(dispatchMock).toHaveBeenCalled();
        });
        expect(result.current.memberMap).toBeUndefined();
        expect(result.current.channelIsPublic).toBe(false);
        const call = dispatchMock.mock.calls[0][0] as { type: string; payload: { kind: string } };
        expect(call.type).toBe("ui/addToast");
        expect(call.payload.kind).toBe("error");
    });

    it("unsubscribes the listener when channelId changes", () => {
        const unsubscribe = vi.fn();
        onSnapshotMock.mockReturnValue(unsubscribe);

        const { rerender } = renderHook(({ id }) => useChannelMeta(id), {
            initialProps: { id: "channel-1" as string | null },
        });
        rerender({ id: "channel-2" });
        expect(unsubscribe).toHaveBeenCalledTimes(1);
    });

    it("treats missing members field as undefined memberMap", async () => {
        onSnapshotMock.mockImplementation((_ref, next: SnapshotObserver) => {
            next(buildSnapshot({ isPublic: true }));
            return () => {};
        });

        const { result } = renderHook(() => useChannelMeta("channel-1"));

        await waitFor(() => {
            expect(result.current.channelIsPublic).toBe(true);
        });
        expect(result.current.memberMap).toBeUndefined();
    });
});
