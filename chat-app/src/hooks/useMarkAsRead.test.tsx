import { renderHook, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const markChannelReadMock = vi.hoisted(() => vi.fn());
vi.mock("./channelReadState", () => ({
    markChannelRead: markChannelReadMock,
}));

let currentUser: { uid: string } | null = { uid: "me" };
vi.mock("../app/hooks", () => ({
    useAppSelector: (selector: (s: unknown) => unknown) =>
        selector({ user: { user: currentUser } }),
}));

import { useMarkAsRead } from "./useMarkAsRead";

describe("useMarkAsRead", () => {
    beforeEach(() => {
        currentUser = { uid: "me" };
        markChannelReadMock.mockReset();
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it("calls markChannelRead with uid and target when signed in", () => {
        const { result } = renderHook(() => useMarkAsRead());
        act(() => {
            result.current({ id: "c1", lastMessageAt: null });
        });
        expect(markChannelReadMock).toHaveBeenCalledWith("me", {
            id: "c1",
            lastMessageAt: null,
        });
    });

    it("accepts a bare channelId string as target", () => {
        const { result } = renderHook(() => useMarkAsRead());
        act(() => {
            result.current("c2");
        });
        expect(markChannelReadMock).toHaveBeenCalledWith("me", "c2");
    });

    it("is a no-op when user is not signed in", () => {
        currentUser = null;
        const { result } = renderHook(() => useMarkAsRead());
        act(() => {
            result.current({ id: "c1", lastMessageAt: null });
        });
        expect(markChannelReadMock).not.toHaveBeenCalled();
    });

    it("is a no-op when target is null/undefined", () => {
        const { result } = renderHook(() => useMarkAsRead());
        act(() => {
            result.current(null);
            result.current(undefined);
        });
        expect(markChannelReadMock).not.toHaveBeenCalled();
    });
});
