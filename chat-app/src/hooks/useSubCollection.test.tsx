import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
    DocumentData,
    QueryDocumentSnapshot,
    QuerySnapshot,
} from "firebase/firestore";

type SnapshotObserver = (snapshot: QuerySnapshot<DocumentData>) => void;
type ErrorObserver = (err: unknown) => void;

const collectionMock = vi.hoisted(() =>
    vi.fn((_db: unknown, ...segments: string[]) => ({
        path: segments.join("/"),
    }))
);
const queryMock = vi.hoisted(() => vi.fn((...args: unknown[]) => ({ args })));
const orderByMock = vi.hoisted(() =>
    vi.fn((field: string, direction: string) => ({ orderBy: { field, direction } }))
);
const limitMock = vi.hoisted(() => vi.fn((n: number) => ({ limit: n })));
const startAfterMock = vi.hoisted(() =>
    vi.fn((cursor: unknown) => ({ startAfter: cursor }))
);
const onSnapshotMock = vi.hoisted(() => vi.fn());
const getDocsMock = vi.hoisted(() => vi.fn());

vi.mock("firebase/firestore", () => ({
    collection: collectionMock,
    query: queryMock,
    orderBy: orderByMock,
    limit: limitMock,
    startAfter: startAfterMock,
    onSnapshot: onSnapshotMock,
    getDocs: getDocsMock,
    Timestamp: class {
        constructor(public seconds: number, public nanoseconds: number) {}
        toMillis() {
            return this.seconds * 1000 + this.nanoseconds / 1e6;
        }
    },
}));

vi.mock("../firebase", () => ({ db: {} }));

vi.mock("../app/hooks", () => ({
    useAppSelector: (selector: (s: unknown) => unknown) =>
        selector({ channel: { channelId: "channel-1" } }),
}));

vi.mock("../utils/reportError", () => ({
    reportError: vi.fn(),
}));

vi.mock("../utils/parseAuthor", () => ({
    parseAuthor: (raw: unknown) =>
        raw ?? { uid: "unknown", displayName: "不明", photoUrl: null },
}));

import useSubCollection from "./useSubCollection";

const buildDocSnapshot = (
    id: string,
    data: Record<string, unknown>
): QueryDocumentSnapshot<DocumentData> =>
    ({
        id,
        data: () => data,
    }) as unknown as QueryDocumentSnapshot<DocumentData>;

const buildTimestamp = (seconds: number) => ({
    seconds,
    nanoseconds: 0,
    toMillis: () => seconds * 1000,
});

describe("useSubCollection", () => {
    beforeEach(() => {
        collectionMock.mockClear();
        queryMock.mockClear();
        orderByMock.mockClear();
        limitMock.mockClear();
        startAfterMock.mockClear();
        onSnapshotMock.mockReset();
        getDocsMock.mockReset();
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it("exposes latest messages in ascending order once the snapshot arrives", async () => {
        onSnapshotMock.mockImplementation((_q, next: SnapshotObserver) => {
            next({
                docs: [
                    buildDocSnapshot("new", {
                        text: "newer",
                        createdAt: buildTimestamp(200),
                    }),
                    buildDocSnapshot("old", {
                        text: "older",
                        createdAt: buildTimestamp(100),
                    }),
                ],
            } as unknown as QuerySnapshot<DocumentData>);
            return () => {};
        });

        const { result } = renderHook(() => useSubCollection("channels", "messages"));

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        expect(result.current.subDocuments.map((d) => d.id)).toEqual(["old", "new"]);
        expect(result.current.hasMore).toBe(false);
    });

    it("surfaces an error message when the snapshot listener fails", async () => {
        onSnapshotMock.mockImplementation(
            (_q, _next: SnapshotObserver, error: ErrorObserver) => {
                error(new Error("boom"));
                return () => {};
            }
        );

        const { result } = renderHook(() => useSubCollection("channels", "messages"));

        await waitFor(() => {
            expect(result.current.error).toBe(
                "メッセージの取得に失敗しました。再読み込みしてください。"
            );
        });
        expect(result.current.loading).toBe(false);
    });

    it("prepends older messages and updates the pagination cursor on loadMore", async () => {
        // Feed the latest listener with exactly PAGE_SIZE=30 items so hasMore stays true.
        const latestDocs = Array.from({ length: 30 }, (_, i) =>
            buildDocSnapshot(`latest-${i}`, {
                text: `latest ${i}`,
                // newest first
                createdAt: buildTimestamp(1000 - i),
            })
        );

        onSnapshotMock.mockImplementation((_q, next: SnapshotObserver) => {
            next({
                docs: latestDocs,
            } as unknown as QuerySnapshot<DocumentData>);
            return () => {};
        });

        getDocsMock.mockResolvedValue({
            docs: [
                buildDocSnapshot("older-1", {
                    text: "older 1",
                    createdAt: buildTimestamp(500),
                }),
            ],
        });

        const { result } = renderHook(() => useSubCollection("channels", "messages"));
        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.hasMore).toBe(true);

        await act(async () => {
            result.current.loadMore();
        });

        await waitFor(() => {
            expect(result.current.subDocuments.some((d) => d.id === "older-1")).toBe(true);
        });
        // Fewer than PAGE_SIZE older docs returned → hasMore flips to false.
        expect(result.current.hasMore).toBe(false);
    });
});
