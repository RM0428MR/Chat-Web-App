import { renderHook, waitFor, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
    DocumentData,
    QueryDocumentSnapshot,
    QuerySnapshot,
} from "firebase/firestore";

type SnapshotObserver = (snapshot: QuerySnapshot<DocumentData>) => void;
type ErrorObserver = (err: unknown) => void;

const collectionMock = vi.hoisted(() => vi.fn((..._: unknown[]) => ({})));
const queryMock = vi.hoisted(() => vi.fn((..._: unknown[]) => ({})));
const whereMock = vi.hoisted(() => vi.fn((..._: unknown[]) => ({})));
const onSnapshotMock = vi.hoisted(() => vi.fn());

vi.mock("firebase/firestore", () => ({
    collection: collectionMock,
    query: queryMock,
    where: whereMock,
    onSnapshot: onSnapshotMock,
}));

vi.mock("../firebase", () => ({ db: {} }));

let currentUser: { uid: string } | null = { uid: "me" };
vi.mock("../app/hooks", () => ({
    useAppSelector: (selector: (s: unknown) => unknown) =>
        selector({ user: { user: currentUser } }),
}));

vi.mock("../utils/reportError", () => ({ reportError: vi.fn() }));

import { useChannels } from "./useChannels";

const buildDoc = (
    id: string,
    data: Record<string, unknown>
): QueryDocumentSnapshot<DocumentData> =>
    ({ id, data: () => data }) as unknown as QueryDocumentSnapshot<DocumentData>;

const snap = (docs: QueryDocumentSnapshot<DocumentData>[]): QuerySnapshot<DocumentData> =>
    ({ docs }) as unknown as QuerySnapshot<DocumentData>;

const ts = (millis: number) => ({ toMillis: () => millis });

describe("useChannels", () => {
    beforeEach(() => {
        currentUser = { uid: "me" };
        collectionMock.mockClear();
        queryMock.mockClear();
        whereMock.mockClear();
        onSnapshotMock.mockReset();
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it("returns empty and not-loading when no user is signed in", () => {
        currentUser = null;
        const { result } = renderHook(() => useChannels());
        expect(result.current.documents).toEqual([]);
        expect(result.current.loading).toBe(false);
        expect(result.current.error).toBeNull();
        expect(onSnapshotMock).not.toHaveBeenCalled();
    });

    it("merges public and member queries, de-duplicates by id, and drops archived", async () => {
        let publicObserver: SnapshotObserver | null = null;
        let memberObserver: SnapshotObserver | null = null;
        onSnapshotMock
            .mockImplementationOnce((_q, next: SnapshotObserver) => {
                publicObserver = next;
                return () => {};
            })
            .mockImplementationOnce((_q, next: SnapshotObserver) => {
                memberObserver = next;
                return () => {};
            });

        const { result } = renderHook(() => useChannels());

        act(() => {
            publicObserver?.(
                snap([
                    buildDoc("public-1", {
                        channelName: "general",
                        isPublic: true,
                        lastMessageAt: ts(300),
                    }),
                    buildDoc("shared", {
                        channelName: "shared",
                        isPublic: true,
                        lastMessageAt: ts(100),
                    }),
                ])
            );
        });
        act(() => {
            memberObserver?.(
                snap([
                    buildDoc("shared", {
                        channelName: "shared",
                        isPublic: false,
                        lastMessageAt: ts(100),
                    }),
                    buildDoc("dm-1", {
                        channelName: "dm",
                        isDM: true,
                        lastMessageAt: ts(500),
                    }),
                    buildDoc("archived", {
                        channelName: "old",
                        archived: true,
                        lastMessageAt: ts(999),
                    }),
                ])
            );
        });

        await waitFor(() => expect(result.current.loading).toBe(false));
        // archived is filtered out; sorted by lastMessageAt desc
        expect(result.current.documents.map((d) => d.id)).toEqual([
            "dm-1",
            "public-1",
            "shared",
        ]);
    });

    it("sets an error when a listener fails", async () => {
        onSnapshotMock.mockImplementation(
            (_q, _next: SnapshotObserver, error: ErrorObserver) => {
                error(new Error("boom"));
                return () => {};
            }
        );

        const { result } = renderHook(() => useChannels());
        await waitFor(() => {
            expect(result.current.error).toMatch(/チャンネル一覧/);
        });
        expect(result.current.loading).toBe(false);
    });
});
