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
const whereMock = vi.hoisted(() => vi.fn(() => ({})));
const onSnapshotMock = vi.hoisted(() => vi.fn());

vi.mock("firebase/firestore", () => ({
    collection: collectionMock,
    query: queryMock,
    where: whereMock,
    onSnapshot: onSnapshotMock,
    Timestamp: class {
        constructor(public seconds: number, public nanoseconds: number) {}
        toMillis() {
            return this.seconds * 1000 + this.nanoseconds / 1e6;
        }
    },
}));
vi.mock("../firebase", () => ({ db: {} }));

let channelId: string | null = "c1";
vi.mock("../app/hooks", () => ({
    useAppSelector: (selector: (s: unknown) => unknown) =>
        selector({ channel: { channelId } }),
}));

vi.mock("../utils/parseAuthor", () => ({
    parseAuthor: (raw: unknown) =>
        raw ?? { uid: "unknown", displayName: "不明", photoUrl: null },
}));

vi.mock("../utils/reportError", () => ({
    reportError: vi.fn(),
    reportListenerTermination: vi.fn().mockReturnValue(false),
}));

import { usePinnedMessages } from "./usePinnedMessages";

const buildDoc = (
    id: string,
    data: Record<string, unknown>
): QueryDocumentSnapshot<DocumentData> =>
    ({ id, data: () => data }) as unknown as QueryDocumentSnapshot<DocumentData>;

const snap = (docs: QueryDocumentSnapshot<DocumentData>[]): QuerySnapshot<DocumentData> =>
    ({ docs }) as unknown as QuerySnapshot<DocumentData>;

const ts = (millis: number) => ({ toMillis: () => millis });

describe("usePinnedMessages", () => {
    beforeEach(() => {
        channelId = "c1";
        onSnapshotMock.mockReset();
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it("returns empty when channelId is null", () => {
        channelId = null;
        const { result } = renderHook(() => usePinnedMessages());
        expect(result.current.pinnedMessages).toEqual([]);
        expect(result.current.loading).toBe(false);
        expect(onSnapshotMock).not.toHaveBeenCalled();
    });

    it("sorts pinned messages by pinnedAt descending (newest pin first)", async () => {
        onSnapshotMock.mockImplementation((_q, next: SnapshotObserver) => {
            next(
                snap([
                    buildDoc("m1", {
                        text: "older pin",
                        pinnedAt: ts(100),
                        pinned: true,
                        author: { uid: "u1", displayName: "A", photoUrl: null },
                    }),
                    buildDoc("m2", {
                        text: "newer pin",
                        pinnedAt: ts(500),
                        pinned: true,
                        author: { uid: "u2", displayName: "B", photoUrl: null },
                    }),
                ])
            );
            return () => {};
        });

        const { result } = renderHook(() => usePinnedMessages());
        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.pinnedMessages.map((m) => m.id)).toEqual(["m2", "m1"]);
    });

    it("falls back to `message` and `timestamp` when text/createdAt are missing", async () => {
        onSnapshotMock.mockImplementation((_q, next: SnapshotObserver) => {
            next(
                snap([
                    buildDoc("m1", {
                        message: "legacy text",
                        timestamp: ts(1000),
                        pinned: true,
                    }),
                ])
            );
            return () => {};
        });

        const { result } = renderHook(() => usePinnedMessages());
        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.pinnedMessages[0].text).toBe("legacy text");
    });

    it("clears loading on listener error", async () => {
        onSnapshotMock.mockImplementation(
            (_q, _next: SnapshotObserver, error: ErrorObserver) => {
                error(new Error("boom"));
                return () => {};
            }
        );
        const { result } = renderHook(() => usePinnedMessages());
        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.pinnedMessages).toEqual([]);
    });
});
