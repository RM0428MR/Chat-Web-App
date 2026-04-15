import { describe, it, expect } from "vitest";
import reducer, { setChannelInfo } from "./channelSlice";

describe("channelSlice", () => {
    it("stores the selected channel information", () => {
        const nextState = reducer(
            undefined,
            setChannelInfo({
                channelId: "channel-1",
                channelName: "general",
                isDM: false,
            })
        );

        expect(nextState.channelId).toBe("channel-1");
        expect(nextState.channelName).toBe("general");
        expect(nextState.isDM).toBe(false);
    });

    it("keeps the default empty channel state", () => {
        const nextState = reducer(undefined, { type: "unknown/action" });

        expect(nextState.channelId).toBeNull();
        expect(nextState.channelName).toBeNull();
        expect(nextState.isDM).toBe(false);
    });
});
