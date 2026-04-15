import { describe, expect, it } from "vitest";
import { buildDirectMessageChannelId } from "./CreateDMModal";

describe("buildDirectMessageChannelId", () => {
    it("returns the same DM id regardless of uid order", () => {
        const first = buildDirectMessageChannelId("user-b", "user-a");
        const second = buildDirectMessageChannelId("user-a", "user-b");

        expect(first).toBe(second);
    });

    it("trims surrounding whitespace from uids", () => {
        const dmId = buildDirectMessageChannelId(" user-a ", " user-b ");

        expect(dmId).toBe(buildDirectMessageChannelId("user-a", "user-b"));
    });
});
