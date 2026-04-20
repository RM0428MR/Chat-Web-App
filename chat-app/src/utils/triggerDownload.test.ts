import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { triggerDownload } from "./triggerDownload";

describe("triggerDownload", () => {
    let appendSpy: ReturnType<typeof vi.spyOn>;
    let removeSpy: ReturnType<typeof vi.spyOn>;
    let clickSpy: ReturnType<typeof vi.fn>;
    let createElementSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        clickSpy = vi.fn();
        createElementSpy = vi.spyOn(document, "createElement").mockImplementation(
            ((tag: string) => {
                const anchor = {
                    tagName: tag.toUpperCase(),
                    href: "",
                    download: "",
                    target: "",
                    rel: "",
                    click: clickSpy,
                } as unknown as HTMLAnchorElement;
                return anchor;
            }) as typeof document.createElement
        );
        appendSpy = vi.spyOn(document.body, "appendChild").mockImplementation(
            ((node: Node) => node) as typeof document.body.appendChild
        );
        removeSpy = vi.spyOn(document.body, "removeChild").mockImplementation(
            ((node: Node) => node) as typeof document.body.removeChild
        );
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("downloads from an https URL", () => {
        triggerDownload("https://example.com/file.png", "file.png");
        expect(createElementSpy).toHaveBeenCalledWith("a");
        expect(clickSpy).toHaveBeenCalledTimes(1);
        expect(appendSpy).toHaveBeenCalledTimes(1);
        expect(removeSpy).toHaveBeenCalledTimes(1);
    });

    it("downloads from a blob: URL", () => {
        triggerDownload("blob:https://example.com/abc-def", "file.bin");
        expect(clickSpy).toHaveBeenCalledTimes(1);
    });

    it("rejects http: (non-https) URLs", () => {
        triggerDownload("http://example.com/file.png", "file.png");
        expect(createElementSpy).not.toHaveBeenCalled();
        expect(clickSpy).not.toHaveBeenCalled();
    });

    it("rejects javascript: URLs (XSS vector)", () => {
        triggerDownload("javascript:alert(1)", "evil.txt");
        expect(createElementSpy).not.toHaveBeenCalled();
        expect(clickSpy).not.toHaveBeenCalled();
    });

    it("rejects data: URLs", () => {
        triggerDownload("data:text/html,<script>alert(1)</script>", "evil.html");
        expect(createElementSpy).not.toHaveBeenCalled();
        expect(clickSpy).not.toHaveBeenCalled();
    });

    it("rejects file: URLs", () => {
        triggerDownload("file:///etc/passwd", "leak.txt");
        expect(clickSpy).not.toHaveBeenCalled();
    });

    it("rejects empty / malformed URLs", () => {
        triggerDownload("", "empty.txt");
        triggerDownload("not a url", "bad.txt");
        expect(clickSpy).not.toHaveBeenCalled();
    });

    it("opens in a new tab when openInNewTab is true", () => {
        let created: HTMLAnchorElement | undefined;
        createElementSpy.mockImplementation(((tag: string) => {
            const anchor = {
                tagName: tag.toUpperCase(),
                href: "",
                download: "",
                target: "",
                rel: "",
                click: clickSpy,
            } as unknown as HTMLAnchorElement;
            created = anchor;
            return anchor;
        }) as typeof document.createElement);

        triggerDownload("https://example.com/a.png", "a.png", { openInNewTab: true });

        expect(created?.target).toBe("_blank");
        expect(created?.rel).toBe("noopener noreferrer");
    });

    it("revokes the object URL when revokeAfter is true", () => {
        const revokeSpy = vi
            .spyOn(URL, "revokeObjectURL")
            .mockImplementation(() => {});
        triggerDownload("blob:https://example.com/xyz", "file.bin", { revokeAfter: true });
        expect(revokeSpy).toHaveBeenCalledWith("blob:https://example.com/xyz");
    });
});
