import { renderHook, waitFor, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
    DocumentData,
    QueryDocumentSnapshot,
    QuerySnapshot,
} from "firebase/firestore";

type SnapshotObserver = (snapshot: QuerySnapshot<DocumentData>) => void;
type ErrorObserver = (err: unknown) => void;

const collectionMock = vi.hoisted(() =>
    vi.fn((_db: unknown, ...segs: string[]) => ({ path: segs.join("/") }))
);
const queryMock = vi.hoisted(() => vi.fn((...args: unknown[]) => ({ args })));
const orderByMock = vi.hoisted(() => vi.fn((f: string) => ({ orderBy: f })));
const onSnapshotMock = vi.hoisted(() => vi.fn());

vi.mock("firebase/firestore", () => ({
    collection: collectionMock,
    query: queryMock,
    orderBy: orderByMock,
    onSnapshot: onSnapshotMock,
}));

vi.mock("../firebase", () => ({ db: {} }));

let currentUserId: string | null = "me";
vi.mock("../app/hooks", () => ({
    useAppSelector: (selector: (s: unknown) => unknown) =>
        selector({ user: { user: currentUserId ? { uid: currentUserId } : null } }),
}));

vi.mock("../utils/reportError", () => ({ reportError: vi.fn() }));

import { useUsers } from "./useUsers";

const buildDocSnapshot = (
    id: string,
    data: Record<string, unknown>
): QueryDocumentSnapshot<DocumentData> =>
    ({ id, data: () => data }) as unknown as QueryDocumentSnapshot<DocumentData>;

const snapshotFromDocs = (
    docs: QueryDocumentSnapshot<DocumentData>[]
): QuerySnapshot<DocumentData> =>
    ({
        docs,
        forEach: (cb: (d: QueryDocumentSnapshot<DocumentData>) => void) => docs.forEach(cb),
    }) as unknown as QuerySnapshot<DocumentData>;

describe("useUsers", () => {
    beforeEach(() => {
        currentUserId = "me";
        collectionMock.mockClear();
        queryMock.mockClear();
        orderByMock.mockClear();
        onSnapshotMock.mockReset();
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it("returns the user list excluding the currently-signed-in user", async () => {
        onSnapshotMock.mockImplementation((_q, next: SnapshotObserver) => {
            next(
                snapshotFromDocs([
                    buildDocSnapshot("me", { displayName: "Me", photoUrl: null }),
                    buildDocSnapshot("u1", { displayName: "Alice", photoUrl: "http://a" }),
                    buildDocSnapshot("u2", { displayName: "Bob", photoUrl: null }),
                ])
            );
            return () => {};
        });

        const { result } = renderHook(() => useUsers());
        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.users.map((u) => u.uid)).toEqual(["u1", "u2"]);
        expect(result.current.users[0].photoUrl).toBe("http://a");
    });

    it("substitutes a fallback displayName when missing", async () => {
        onSnapshotMock.mockImplementation((_q, next: SnapshotObserver) => {
            next(snapshotFromDocs([buildDocSnapshot("u1", {})]));
            return () => {};
        });

        const { result } = renderHook(() => useUsers());
        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.users[0].displayName).toBe("不明なユーザー");
    });

    it("clears loading on listener error", async () => {
        onSnapshotMock.mockImplementation(
            (_q, _next: SnapshotObserver, error: ErrorObserver) => {
                error(new Error("boom"));
                return () => {};
            }
        );
        const { result } = renderHook(() => useUsers());
        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.users).toEqual([]);
    });

    it("re-subscribes when the current user id changes", async () => {
        let observer: SnapshotObserver | null = null;
        const unsubscribe = vi.fn();
        onSnapshotMock.mockImplementation((_q, next: SnapshotObserver) => {
            observer = next;
            return unsubscribe;
        });

        const { rerender, result } = renderHook(() => useUsers());
        act(() => {
            observer?.(snapshotFromDocs([buildDocSnapshot("me", { displayName: "Me" })]));
        });
        await waitFor(() => expect(result.current.loading).toBe(false));

        currentUserId = "other";
        rerender();
        expect(unsubscribe).toHaveBeenCalled();
    });
});
