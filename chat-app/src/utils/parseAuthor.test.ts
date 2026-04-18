import { describe, expect, it } from "vitest";
import { parseAuthor } from "./parseAuthor";

describe("parseAuthor", () => {
    it("accepts a valid new-shape author", () => {
        expect(
            parseAuthor({ uid: "u1", displayName: "Alice", photoUrl: null }),
        ).toEqual({ uid: "u1", displayName: "Alice", photoUrl: null });
    });

    it("migrates legacy { user.photo } to photoUrl", () => {
        expect(
            parseAuthor({
                uid: "u2",
                displayName: "Bob",
                photo: "https://example.com/b.png",
            }),
        ).toEqual({
            uid: "u2",
            displayName: "Bob",
            photoUrl: "https://example.com/b.png",
        });
    });

    it("falls back when displayName is empty or missing", () => {
        expect(parseAuthor({ uid: "u3", photoUrl: null })).toEqual({
            uid: "u3",
            displayName: "不明なユーザー",
            photoUrl: null,
        });
    });

    it("falls back for completely invalid input", () => {
        expect(parseAuthor(null)).toEqual({
            uid: "",
            displayName: "不明なユーザー",
            photoUrl: null,
        });
        expect(parseAuthor(undefined)).toEqual({
            uid: "",
            displayName: "不明なユーザー",
            photoUrl: null,
        });
        expect(parseAuthor(42)).toEqual({
            uid: "",
            displayName: "不明なユーザー",
            photoUrl: null,
        });
    });

    it("strips unknown keys", () => {
        const raw = {
            uid: "u4",
            displayName: "Carol",
            photoUrl: null,
            admin: true,
        };
        const out = parseAuthor(raw);
        expect(out).toEqual({ uid: "u4", displayName: "Carol", photoUrl: null });
        expect((out as unknown as { admin?: boolean }).admin).toBeUndefined();
    });
});
