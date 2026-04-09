import { describe, it, expect } from "vitest";
import reducer, { setChannelInfo } from "./channelSlice";

describe("channelSlice", () => {
    it("stores the selected channel information", () => {
        const nextState = reducer(
            undefined,
            setChannelInfo({
                channelId: "channel-1",
                channelName: "general",
            })
        );

        expect(nextState.channelId).toBe("channel-1");
        expect(nextState.channelName).toBe("general");
    });

    it("keeps the default empty channel state", () => {
        const nextState = reducer(undefined, { type: "unknown/action" });

        expect(nextState.channelId).toBeNull();
        expect(nextState.channelName).toBeNull();
    });
});
