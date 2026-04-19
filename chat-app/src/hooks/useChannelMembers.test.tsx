import { renderHook, waitFor, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
    DocumentData,
    QueryDocumentSnapshot,
    QuerySnapshot,
} from "firebase/firestore";

type SnapshotObserver = (snapshot: QuerySnapshot<DocumentData>) => void;
type ErrorObserver = (err: unknown) => void;

const collectionMock = vi.hoisted(() => vi.fn(() => ({})));
const queryMock = vi.hoisted(() => vi.fn(() => ({})));
const whereMock = vi.hoisted(() => vi.fn(() => ({})));
const documentIdMock = vi.hoisted(() => vi.fn(() => "__name__"));
const onSnapshotMock = vi.hoisted(() => vi.fn());

vi.mock("firebase/firestore", () => ({
    collection: collectionMock,
    query: queryMock,
    where: whereMock,
    documentId: documentIdMock,
    onSnapshot: onSnapshotMock,
}));
vi.mock("../firebase", () => ({ db: {} }));
vi.mock("../utils/reportError", () => ({ reportError: vi.fn() }));

import { useChannelMembers } from "./useChannelMembers";

const buildDoc = (
    id: string,
    data: Record<string, unknown>
): QueryDocumentSnapshot<DocumentData> =>
    ({ id, data: () => data }) as unknown as QueryDocumentSnapshot<DocumentData>;

const snap = (docs: QueryDocumentSnapshot<DocumentData>[]): QuerySnapshot<DocumentData> =>
    ({ docs }) as unknown as QuerySnapshot<DocumentData>;

describe("useChannelMembers", () => {
    beforeEach(() => {
        collectionMock.mockClear();
        queryMock.mockClear();
        whereMock.mockClear();
        onSnapshotMock.mockReset();
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it("returns empty, not-loading when channelId is null", () => {
        const memberMap = { a: true };
        const { result } = renderHook(() => useChannelMembers(null, memberMap));
        expect(result.current.members).toEqual([]);
        expect(result.current.loading).toBe(false);
        expect(onSnapshotMock).not.toHaveBeenCalled();
    });

    it("returns empty when memberMap is undefined", () => {
        const { result } = renderHook(() => useChannelMembers("c1", undefined));
        expect(result.current.members).toEqual([]);
        expect(onSnapshotMock).not.toHaveBeenCalled();
    });

    it("returns empty when all members are false in memberMap", () => {
        const memberMap = { a: false, b: false };
        const { result } = renderHook(() => useChannelMembers("c1", memberMap));
        expect(result.current.members).toEqual([]);
        expect(onSnapshotMock).not.toHaveBeenCalled();
    });

    it("fetches and sorts members by displayName", async () => {
        onSnapshotMock.mockImplementation((_q, next: SnapshotObserver) => {
            next(
                snap([
                    buildDoc("u2", { displayName: "Bob", photoUrl: null }),
                    buildDoc("u1", { displayName: "Alice", photoUrl: "http://a" }),
                ])
            );
            return () => {};
        });

        const memberMap = { u1: true, u2: true };
        const { result } = renderHook(() => useChannelMembers("c1", memberMap));
        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.members.map((m) => m.uid)).toEqual(["u1", "u2"]);
    });

    it("batches membership lookups when exceeding 30 uids", () => {
        const members: Record<string, boolean> = {};
        for (let i = 0; i < 35; i++) members[`u${i}`] = true;

        onSnapshotMock.mockImplementation(() => () => {});
        renderHook(() => useChannelMembers("c1", members));
        // 2 batches (30 + 5) → 2 onSnapshot calls
        expect(onSnapshotMock).toHaveBeenCalledTimes(2);
    });

    it("sets a partial error message when a batch errors but still commits", async () => {
        let successObs: SnapshotObserver | null = null;
        let errorCb: ErrorObserver | null = null;
        onSnapshotMock
            .mockImplementationOnce((_q, next: SnapshotObserver) => {
                successObs = next;
                return () => {};
            })
            .mockImplementationOnce((_q, _next: SnapshotObserver, err: ErrorObserver) => {
                errorCb = err;
                return () => {};
            });

        const members: Record<string, boolean> = {};
        for (let i = 0; i < 35; i++) members[`u${i}`] = true;

        const { result } = renderHook(() => useChannelMembers("c1", members));

        act(() => {
            successObs?.(
                snap([buildDoc("u0", { displayName: "Alice" })])
            );
            errorCb?.(new Error("permission denied"));
        });

        await waitFor(() => {
            expect(result.current.error).toMatch(/一部のメンバー情報/);
        });
        expect(result.current.members.map((m) => m.uid)).toEqual(["u0"]);
    });

    it("unsubscribes all batches on unmount", () => {
        const unsubscribe = vi.fn();
        onSnapshotMock.mockImplementation(() => unsubscribe);
        const members: Record<string, boolean> = {};
        for (let i = 0; i < 35; i++) members[`u${i}`] = true;

        const { unmount } = renderHook(() => useChannelMembers("c1", members));
        unmount();
        expect(unsubscribe).toHaveBeenCalledTimes(2);
    });
});
