import { describe, it, expect } from "vitest";
import { channelReducer as reducer, setChannelInfo } from "./channelSlice";

describe("channelSlice", () => {
    it("stores the selected channel information", () => {
        const nextState = reducer(
            undefined,
            setChannelInfo({
                channelId: "channel-1",
            })
        );

        expect(nextState.channelId).toBe("channel-1");
    });

    it("keeps the default empty channel state", () => {
        const nextState = reducer(undefined, { type: "unknown/action" });

        expect(nextState.channelId).toBeNull();
    });
});
