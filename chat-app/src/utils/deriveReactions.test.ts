import { describe, expect, it } from "vitest";
import { deriveReactions } from "./deriveReactions";

describe("deriveReactions", () => {
    it("groups reactions by emoji", () => {
        const out = deriveReactions({ alice: ["👍", "❤️"], bob: ["👍"] });
        const byEmoji = Object.fromEntries(out.map((r) => [r.emoji, r.userIds]));
        expect(byEmoji["👍"]).toEqual(["alice", "bob"]);
        expect(byEmoji["❤️"]).toEqual(["alice"]);
    });

    it("returns [] for undefined input", () => {
        expect(deriveReactions(undefined)).toEqual([]);
    });

    it("skips non-array emoji entries defensively", () => {
        const out = deriveReactions({
            alice: ["👍"],
            // @ts-expect-error — defensive: Firestore rogue shape
            bob: "not-an-array",
        });
        expect(out.find((r) => r.emoji === "👍")?.userIds).toEqual(["alice"]);
    });
});
