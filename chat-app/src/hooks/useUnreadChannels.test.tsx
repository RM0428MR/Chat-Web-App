import { renderHook, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChannelDocument } from "../Types";

const loadReadStateMock = vi.hoisted(() => vi.fn());
const getUnreadChannelIdsMock = vi.hoisted(() => vi.fn());

vi.mock("./channelReadState", () => ({
    READ_STATE_CHANGED_EVENT: "chat-read-state-changed",
    loadReadState: loadReadStateMock,
    getUnreadChannelIds: getUnreadChannelIdsMock,
}));

let currentUser: { uid: string } | null = { uid: "me" };
vi.mock("../app/hooks", () => ({
    useAppSelector: (selector: (s: unknown) => unknown) =>
        selector({ user: { user: currentUser } }),
}));

import { useUnreadChannels } from "./useUnreadChannels";

const makeChannel = (id: string): ChannelDocument =>
    ({
        id,
        channelName: id,
        description: "",
        createdBy: "u1",
        members: {},
        archived: false,
        isPublic: true,
        isDM: false,
        createdAt: null,
        lastMessageAt: null,
    }) as ChannelDocument;

describe("useUnreadChannels", () => {
    beforeEach(() => {
        currentUser = { uid: "me" };
        loadReadStateMock.mockReset();
        getUnreadChannelIdsMock.mockReset();
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it("returns an empty set when there is no signed-in user", () => {
        currentUser = null;
        const channels = [makeChannel("c1")];
        const { result } = renderHook(() => useUnreadChannels(channels, null));
        expect(result.current.size).toBe(0);
        expect(loadReadStateMock).not.toHaveBeenCalled();
    });

    it("computes unread ids from read state and active channel", () => {
        loadReadStateMock.mockReturnValue({ c1: 100 });
        getUnreadChannelIdsMock.mockReturnValue(new Set(["c2"]));

        const channels = [makeChannel("c1"), makeChannel("c2")];
        const { result } = renderHook(() => useUnreadChannels(channels, "c1"));
        expect(result.current.has("c2")).toBe(true);
        expect(getUnreadChannelIdsMock).toHaveBeenCalledWith(channels, { c1: 100 }, "c1");
    });

    it("refreshes on the READ_STATE_CHANGED_EVENT", () => {
        loadReadStateMock.mockReturnValue({});
        getUnreadChannelIdsMock.mockReturnValue(new Set());

        const channels = [makeChannel("c1")];
        renderHook(() => useUnreadChannels(channels, null));
        const baseCalls = getUnreadChannelIdsMock.mock.calls.length;

        act(() => {
            window.dispatchEvent(new Event("chat-read-state-changed"));
        });
        expect(getUnreadChannelIdsMock).toHaveBeenCalledTimes(baseCalls + 1);
    });

    it("refreshes on cross-tab storage events", () => {
        loadReadStateMock.mockReturnValue({});
        getUnreadChannelIdsMock.mockReturnValue(new Set());
        const channels = [makeChannel("c1")];
        renderHook(() => useUnreadChannels(channels, null));
        const baseCalls = getUnreadChannelIdsMock.mock.calls.length;

        act(() => {
            window.dispatchEvent(new Event("storage"));
        });
        expect(getUnreadChannelIdsMock).toHaveBeenCalledTimes(baseCalls + 1);
    });

    it("removes event listeners on unmount", () => {
        const removeSpy = vi.spyOn(window, "removeEventListener");
        loadReadStateMock.mockReturnValue({});
        getUnreadChannelIdsMock.mockReturnValue(new Set());
        const { unmount } = renderHook(() => useUnreadChannels([], null));
        unmount();
        const kinds = removeSpy.mock.calls.map((c) => c[0]);
        expect(kinds).toContain("chat-read-state-changed");
        expect(kinds).toContain("storage");
    });
});
