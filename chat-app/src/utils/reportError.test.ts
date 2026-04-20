import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    humanizeFirebaseError,
    isNonRetryableFirebaseError,
    reportError,
    setExternalReportSink,
} from "./reportError";

describe("reportError", () => {
    let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        consoleErrorSpy.mockRestore();
        setExternalReportSink(null);
    });

    it("logs Error instance with context prefix", () => {
        const err = new Error("boom");
        reportError(err, "Module.func");
        expect(consoleErrorSpy).toHaveBeenCalledWith("[Module.func] Error: boom", err);
    });

    it("logs string errors as-is", () => {
        reportError("string-error", "ctx");
        expect(consoleErrorSpy).toHaveBeenCalledWith("[ctx] string-error", "string-error");
    });

    it("includes extras when provided", () => {
        const err = new Error("x");
        reportError(err, "Module.func", { channelId: "c1", attempt: 2 });
        expect(consoleErrorSpy).toHaveBeenCalledWith(
            "[Module.func] Error: x",
            expect.objectContaining({ error: err, channelId: "c1", attempt: 2 }),
        );
    });

    it("forwards to external sink when set", () => {
        const sink = vi.fn();
        setExternalReportSink(sink);
        const err = new Error("y");
        reportError(err, "ctx", { a: 1 });
        expect(sink).toHaveBeenCalledWith(err, "ctx", { a: 1 });
    });

    it("does not throw when external sink throws", () => {
        setExternalReportSink(() => {
            throw new Error("sink failure");
        });
        expect(() => reportError(new Error("z"), "ctx")).not.toThrow();
    });
});

describe("humanizeFirebaseError", () => {
    const cases: Array<[string, RegExp]> = [
        ["permission-denied", /権限/],
        ["unauthenticated", /サインイン/],
        ["unavailable", /サーバー/],
        ["not-found", /見つかり/],
        ["resource-exhausted", /集中/],
        ["invalid-argument", /不正/],
    ];

    for (const [code, pattern] of cases) {
        it(`maps ${code} to a specific message`, () => {
            expect(humanizeFirebaseError({ code })).toMatch(pattern);
        });
    }

    it("falls back to a generic message for unknown codes", () => {
        expect(humanizeFirebaseError({ code: "weird-code" })).toBe("処理に失敗しました。");
    });

    it("handles non-object errors", () => {
        expect(humanizeFirebaseError(new Error("x"))).toBe("処理に失敗しました。");
        expect(humanizeFirebaseError(undefined)).toBe("処理に失敗しました。");
    });
});

describe("isNonRetryableFirebaseError", () => {
    it.each([
        "permission-denied",
        "unauthenticated",
        "invalid-argument",
        "not-found",
        "failed-precondition",
        "already-exists",
    ])("returns true for %s", (code) => {
        expect(isNonRetryableFirebaseError({ code })).toBe(true);
    });

    it.each(["unavailable", "deadline-exceeded", "internal", ""])(
        "returns false for %s",
        (code) => {
            expect(isNonRetryableFirebaseError({ code })).toBe(false);
        },
    );

    it("returns false for errors without code", () => {
        expect(isNonRetryableFirebaseError(new Error("nope"))).toBe(false);
    });
});
