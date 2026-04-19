import { describe, expect, it } from "vitest";
import { formatFileSize } from "./formatFileSize";

describe("formatFileSize", () => {
    it("formats values under 1 KiB as bytes", () => {
        expect(formatFileSize(0)).toBe("0 B");
        expect(formatFileSize(1)).toBe("1 B");
        expect(formatFileSize(1023)).toBe("1023 B");
    });

    it("formats values under 1 MiB as kilobytes with one decimal", () => {
        expect(formatFileSize(1024)).toBe("1.0 KB");
        expect(formatFileSize(1536)).toBe("1.5 KB");
        expect(formatFileSize(1024 * 1024 - 1)).toBe("1024.0 KB");
    });

    it("formats values of 1 MiB and above as megabytes with one decimal", () => {
        expect(formatFileSize(1024 * 1024)).toBe("1.0 MB");
        expect(formatFileSize(1024 * 1024 * 2.5)).toBe("2.5 MB");
    });
});
