import { Timestamp } from "firebase/firestore";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getUnreadChannelIds, markChannelRead } from "./channelReadState";

afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
});

describe("channelReadState", () => {
    it("keeps channels unread when their last message is newer than the read marker", () => {
        const channels = [
            {
                id: "general",
                channelName: "general",
                description: "",
                createdBy: "u1",
                members: {},
                archived: false,
                isPublic: true,
                isDM: false,
                createdAt: null,
                lastMessageAt: Timestamp.fromMillis(2_000),
            },
            {
                id: "random",
                channelName: "random",
                description: "",
                createdBy: "u1",
                members: {},
                archived: false,
                isPublic: true,
                isDM: false,
                createdAt: null,
                lastMessageAt: Timestamp.fromMillis(1_000),
            },
        ];

        const unread = getUnreadChannelIds(channels, { random: 1_500 }, null);

        expect(unread.has("general")).toBe(true);
        expect(unread.has("random")).toBe(false);
    });

    it("excludes the active channel from unread calculations", () => {
        const channels = [
            {
                id: "general",
                channelName: "general",
                description: "",
                createdBy: "u1",
                members: {},
                archived: false,
                isPublic: true,
                isDM: false,
                createdAt: null,
                lastMessageAt: Timestamp.fromMillis(2_000),
            },
        ];

        const unread = getUnreadChannelIds(channels, {}, "general");

        expect(unread.size).toBe(0);
    });

    it("writes read state for the current user", () => {
        const setItem = vi.spyOn(window.localStorage, "setItem");
        const dispatchEvent = vi.spyOn(window, "dispatchEvent");

        markChannelRead("user-1", "general", 1_234);

        expect(setItem).toHaveBeenCalled();
        expect(dispatchEvent).toHaveBeenCalled();

        const stored = window.localStorage.getItem("chat-read-state-user-1");
        expect(stored).not.toBeNull();
        expect(stored).toContain("general");
    });
});
