import { renderHook, waitFor } from "@testing-library/react";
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
const onSnapshotMock = vi.hoisted(() => vi.fn());

vi.mock("firebase/firestore", () => ({
    collection: collectionMock,
    query: queryMock,
    onSnapshot: onSnapshotMock,
}));
vi.mock("../firebase", () => ({ db: {} }));

let currentUser: { uid: string } | null = { uid: "me" };
vi.mock("../app/hooks", () => ({
    useAppSelector: (selector: (s: unknown) => unknown) =>
        selector({ user: { user: currentUser } }),
}));

vi.mock("../utils/reportError", () => ({ reportError: vi.fn() }));

import { useUserDirectory } from "./useUserDirectory";

const buildDoc = (
    id: string,
    data: Record<string, unknown>
): QueryDocumentSnapshot<DocumentData> =>
    ({ id, data: () => data }) as unknown as QueryDocumentSnapshot<DocumentData>;

const snap = (docs: QueryDocumentSnapshot<DocumentData>[]): QuerySnapshot<DocumentData> =>
    ({ docs }) as unknown as QuerySnapshot<DocumentData>;

describe("useUserDirectory", () => {
    beforeEach(() => {
        currentUser = { uid: "me" };
        collectionMock.mockClear();
        queryMock.mockClear();
        onSnapshotMock.mockReset();
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it("returns empty when no user is signed in", () => {
        currentUser = null;
        const { result } = renderHook(() => useUserDirectory());
        expect(result.current.documents).toEqual([]);
        expect(result.current.loading).toBe(false);
        expect(onSnapshotMock).not.toHaveBeenCalled();
    });

    it("returns documents sorted by displayName (Japanese locale)", async () => {
        onSnapshotMock.mockImplementation((_q, next: SnapshotObserver) => {
            next(
                snap([
                    buildDoc("u2", { displayName: "鈴木" }),
                    buildDoc("u1", { displayName: "佐藤" }),
                    buildDoc("u3", { displayName: "Alpha" }),
                ])
            );
            return () => {};
        });

        const { result } = renderHook(() => useUserDirectory());
        await waitFor(() => expect(result.current.loading).toBe(false));
        // locale sort: ASCII first, then 佐 (さ) before 鈴 (す)
        expect(result.current.documents.map((d) => d.id)).toEqual(["u3", "u1", "u2"]);
    });

    it("coerces missing fields defensively", async () => {
        onSnapshotMock.mockImplementation((_q, next: SnapshotObserver) => {
            next(snap([buildDoc("u1", {})]));
            return () => {};
        });
        const { result } = renderHook(() => useUserDirectory());
        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.documents[0]).toMatchObject({
            id: "u1",
            displayName: "",
            photoUrl: null,
        });
    });

    it("surfaces an error message on listener failure", async () => {
        onSnapshotMock.mockImplementation(
            (_q, _next: SnapshotObserver, error: ErrorObserver) => {
                error(new Error("boom"));
                return () => {};
            }
        );
        const { result } = renderHook(() => useUserDirectory());
        await waitFor(() => expect(result.current.error).toMatch(/取得に失敗/));
        expect(result.current.loading).toBe(false);
    });
});
