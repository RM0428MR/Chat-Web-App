import { describe, expect, it } from "vitest";
import { cx } from "./cx";

describe("cx", () => {
    it("joins string arguments with a single space", () => {
        expect(cx("a", "b", "c")).toBe("a b c");
    });

    it("drops falsy values (null, undefined, false, empty string, 0)", () => {
        expect(cx("a", null, undefined, false, "", 0, "b")).toBe("a b");
    });

    it("accepts a dictionary and emits keys whose value is truthy", () => {
        expect(cx("base", { active: true, disabled: false, selected: true })).toBe(
            "base active selected"
        );
    });

    it("mixes string and dict arguments", () => {
        expect(cx("btn", { "btn--primary": true }, "large")).toBe(
            "btn btn--primary large"
        );
    });

    it("coerces numbers to strings", () => {
        expect(cx("col", 3)).toBe("col 3");
    });

    it("returns an empty string for no truthy inputs", () => {
        expect(cx(null, undefined, false, "", 0)).toBe("");
    });

    it("returns an empty string when called with no arguments", () => {
        expect(cx()).toBe("");
    });
});
