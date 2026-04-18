import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import useFileUpload from "./useFileUpload";

vi.mock("../firebase", () => ({
    storage: {},
}));

const makeFile = (name: string, size: number, type: string) => {
    const content = new Uint8Array(size);
    return new File([content], name, { type });
};

describe("useFileUpload.validateFiles", () => {
    it("rejects disallowed MIME types", () => {
        const { result } = renderHook(() => useFileUpload());
        const file = makeFile("evil.exe", 1024, "application/x-msdownload");
        const { valid, errors } = result.current.validateFiles([file]);
        expect(valid).toHaveLength(0);
        expect(errors.join(" ")).toMatch(/許可されていない/);
    });

    it("rejects files over 10 MB", () => {
        const { result } = renderHook(() => useFileUpload());
        const file = makeFile("huge.png", 11 * 1024 * 1024, "image/png");
        const { valid, errors } = result.current.validateFiles([file]);
        expect(valid).toHaveLength(0);
        expect(errors.join(" ")).toMatch(/上限/);
    });

    it("rejects batches beyond the 5-file limit", () => {
        const { result } = renderHook(() => useFileUpload());
        const files = Array.from({ length: 6 }, (_, i) =>
            makeFile(`f${i}.png`, 128, "image/png"),
        );
        const { valid, errors } = result.current.validateFiles(files);
        expect(valid).toHaveLength(0);
        expect(errors.join(" ")).toMatch(/最大5件/);
    });

    it("accepts allowed image/pdf/text mixes and generates preview URLs for images", () => {
        const createObjectURL = vi.fn(() => "blob:preview");
        Object.defineProperty(URL, "createObjectURL", {
            configurable: true,
            value: createObjectURL,
        });

        const { result } = renderHook(() => useFileUpload());
        const files = [
            makeFile("a.png", 512, "image/png"),
            makeFile("b.pdf", 256, "application/pdf"),
            makeFile("c.txt", 128, "text/plain"),
        ];
        const { valid, errors } = result.current.validateFiles(files);
        expect(errors).toEqual([]);
        expect(valid).toHaveLength(3);
        expect(valid[0].previewUrl).toBe("blob:preview");
        expect(valid[1].previewUrl).toBeNull();
        expect(valid[2].previewUrl).toBeNull();
    });
});
