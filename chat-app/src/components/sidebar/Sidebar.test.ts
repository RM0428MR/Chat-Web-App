import { describe, expect, it, vi } from "vitest";
import { buildDirectMessageLabel, getDirectMessagePeerId } from "./Sidebar";
import { ChannelDocument, UserDocument } from "../../Types";

vi.mock("../../firebase", () => ({
    auth: {
        signOut: vi.fn(),
    },
}));

const createChannel = (): ChannelDocument => ({
    id: "dm-1",
    channelName: "DM",
    description: "",
    createdBy: "user-a",
    members: {
        "user-a": true,
        "user-b": true,
    },
    archived: false,
    isPublic: false,
    isDM: true,
    createdAt: null,
    lastMessageAt: null,
});

describe("DM sidebar helpers", () => {
    it("finds the peer uid for a 1:1 DM", () => {
        expect(getDirectMessagePeerId(createChannel(), "user-a")).toBe("user-b");
    });

    it("builds a readable label from the peer profile", () => {
        const usersById = new Map<string, UserDocument>([
            [
                "user-b",
                {
                    id: "user-b",
                    displayName: "Alice",
                    photoUrl: null,
                    createdAt: null,
                    updatedAt: null,
                },
            ],
        ]);

        expect(buildDirectMessageLabel(createChannel(), "user-a", usersById)).toBe("Alice");
    });

    it("falls back to a short uid when the peer profile is missing", () => {
        const usersById = new Map<string, UserDocument>();

        expect(buildDirectMessageLabel(createChannel(), "user-a", usersById)).toBe("user-b");
    });
});
