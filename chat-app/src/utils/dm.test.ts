import { describe, expect, it } from "vitest";
import type { ChannelDocument, UserDocument } from "../Types";
import {
    buildDirectMessageChannelId,
    getDirectMessageLabel,
    getDirectMessagePeerId,
} from "./dm";

const buildChannel = (overrides: Partial<ChannelDocument> = {}): ChannelDocument => ({
    id: "dm:alpha__beta",
    channelName: "DM: ベータ",
    description: "",
    createdBy: "alpha",
    members: { alpha: true, beta: true },
    archived: false,
    isPublic: false,
    isDM: true,
    createdAt: null,
    lastMessageAt: null,
    ...overrides,
});

const buildUser = (id: string, displayName: string): UserDocument => ({
    id,
    displayName,
    photoUrl: null,
    createdAt: null,
    updatedAt: null,
});

describe("dm utils", () => {
    it("builds a deterministic DM channel id", () => {
        expect(buildDirectMessageChannelId("beta", "alpha")).toBe("dm:alpha__beta");
    });

    it("throws when attempting to build a self-DM", () => {
        expect(() => buildDirectMessageChannelId("alpha", "alpha")).toThrow(
            /self-DM/,
        );
    });

    it("throws when either uid is missing", () => {
        expect(() => buildDirectMessageChannelId("", "beta")).toThrow();
        expect(() => buildDirectMessageChannelId("alpha", "")).toThrow();
    });

    it("resolves the peer id from members", () => {
        expect(getDirectMessagePeerId({ alpha: true, beta: true }, "alpha")).toBe("beta");
    });

    it("prefers the latest user directory label for DM channels", () => {
        const channel = buildChannel();
        const usersById = new Map<string, UserDocument>([
            ["beta", buildUser("beta", "ベータ最新版")],
        ]);

        expect(getDirectMessageLabel(channel, "alpha", usersById)).toBe("ベータ最新版");
    });

    it("falls back to stored channel name when the peer is not in the directory", () => {
        const channel = buildChannel({ channelName: "DM: 旧表示名" });

        expect(getDirectMessageLabel(channel, "alpha", new Map())).toBe("旧表示名");
    });

    it("falls back to the truncated peer uid when channel name is empty", () => {
        const channel = buildChannel({
            channelName: "",
            members: { alpha: true, "beta-very-long-id": true },
        });

        expect(getDirectMessageLabel(channel, "alpha", new Map())).toBe("beta-ver");
    });

    it("returns a generic DM label when the current user is not set", () => {
        const channel = buildChannel({ channelName: "" });

        expect(getDirectMessageLabel(channel, null, new Map())).toBe("ダイレクトメッセージ");
    });

    it("returns the raw channel name for non-DM channels", () => {
        const channel = buildChannel({ isDM: false, channelName: "general" });

        expect(getDirectMessageLabel(channel, "alpha", new Map())).toBe("general");
    });
});
