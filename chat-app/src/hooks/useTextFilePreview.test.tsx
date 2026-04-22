import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getBlobMock = vi.hoisted(() => vi.fn());
const storageRefMock = vi.hoisted(() => vi.fn((_s: unknown, url: string) => ({ url })));
const triggerDownloadMock = vi.hoisted(() => vi.fn());
const dispatchMock = vi.hoisted(() => vi.fn());
const reportErrorMock = vi.hoisted(() => vi.fn());
const createObjectURLMock = vi.hoisted(() => vi.fn(() => "blob:mock"));
const revokeObjectURLMock = vi.hoisted(() => vi.fn());

vi.mock("firebase/storage", () => ({
    ref: storageRefMock,
    getBlob: getBlobMock,
}));

vi.mock("../firebase", () => ({ storage: {} }));

vi.mock("../app/hooks", () => ({
    useAppDispatch: () => dispatchMock,
}));

vi.mock("../features/uiSlice", () => ({
    addToast: (payload: unknown) => ({ type: "ui/addToast", payload }),
}));

vi.mock("../utils/reportError", () => ({
    reportError: reportErrorMock,
}));

vi.mock("../utils/triggerDownload", () => ({
    triggerDownload: triggerDownloadMock,
}));

import { useTextFilePreview, isSafeAttachmentUrl } from "./useTextFilePreview";

const VALID_URL = "https://storage.example.com/channels/c1/attachments/file.txt";

describe("isSafeAttachmentUrl", () => {
    it("accepts https URLs", () => {
        expect(isSafeAttachmentUrl(VALID_URL)).toBe(true);
    });
    it("rejects non-https schemes for real origins", () => {
        expect(isSafeAttachmentUrl("http://example.com/a.txt")).toBe(false);
        expect(isSafeAttachmentUrl("javascript:alert(1)")).toBe(false);
        expect(isSafeAttachmentUrl("data:text/html,<script>")).toBe(false);
    });
    it("accepts emulator loopback URLs (http on 127.0.0.1 / localhost) for local E2E", () => {
        expect(isSafeAttachmentUrl("http://127.0.0.1:9199/v0/b/demo/o/a.png?alt=media"))
            .toBe(true);
        expect(isSafeAttachmentUrl("http://localhost:9199/v0/b/demo/o/a.png?alt=media"))
            .toBe(true);
    });
    it("rejects malformed input", () => {
        expect(isSafeAttachmentUrl("not a url")).toBe(false);
        expect(isSafeAttachmentUrl("")).toBe(false);
    });
});

describe("useTextFilePreview", () => {
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;

    beforeEach(() => {
        getBlobMock.mockReset();
        triggerDownloadMock.mockReset();
        dispatchMock.mockReset();
        reportErrorMock.mockReset();
        createObjectURLMock.mockClear();
        revokeObjectURLMock.mockClear();
        URL.createObjectURL = createObjectURLMock as unknown as typeof URL.createObjectURL;
        URL.revokeObjectURL = revokeObjectURLMock as unknown as typeof URL.revokeObjectURL;
    });

    afterEach(() => {
        URL.createObjectURL = originalCreate;
        URL.revokeObjectURL = originalRevoke;
    });

    it("handleExpandToggle fetches the full text once via Storage getBlob and caches it", async () => {
        const blob = new Blob(["full-content"], { type: "text/plain" });
        getBlobMock.mockResolvedValue(blob);

        const { result } = renderHook(() =>
            useTextFilePreview({ messageId: "m1", textFileUrl: VALID_URL }),
        );

        await act(async () => {
            result.current.handleExpandToggle();
        });

        await waitFor(() => {
            expect(result.current.fullText).toBe("full-content");
        });
        expect(result.current.textExpanded).toBe(true);
        expect(getBlobMock).toHaveBeenCalledTimes(1);

        // Collapsing and re-expanding should reuse the cached text.
        act(() => {
            result.current.handleExpandToggle();
        });
        await act(async () => {
            result.current.handleExpandToggle();
        });
        expect(getBlobMock).toHaveBeenCalledTimes(1);
    });

    it("handleDownload on success wires the blob URL through triggerDownload with revokeAfter", async () => {
        const blob = new Blob(["data"]);
        getBlobMock.mockResolvedValue(blob);

        const { result } = renderHook(() =>
            useTextFilePreview({ messageId: "m1", textFileUrl: VALID_URL }),
        );

        await act(async () => {
            await result.current.handleDownload(VALID_URL, "file.txt");
        });

        expect(createObjectURLMock).toHaveBeenCalledWith(blob);
        expect(triggerDownloadMock).toHaveBeenCalledWith("blob:mock", "file.txt", {
            revokeAfter: true,
        });
        expect(dispatchMock).not.toHaveBeenCalled();
    });

    it("handleDownload on failure dispatches an error toast and does NOT fall back to opening a new tab", async () => {
        // Storage SDK fails AND the fetch fallback inside getFileBlob also fails.
        getBlobMock.mockRejectedValue(new Error("cors-or-network"));
        const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(
            new TypeError("Failed to fetch"),
        );

        const { result } = renderHook(() =>
            useTextFilePreview({ messageId: "m1", textFileUrl: VALID_URL }),
        );

        await act(async () => {
            await result.current.handleDownload(VALID_URL, "file.txt");
        });

        // Critical assertion: no openInNewTab / target=_blank fallback.
        expect(triggerDownloadMock).not.toHaveBeenCalled();
        // User is informed via toast.
        const dispatched = dispatchMock.mock.calls[0]?.[0] as
            | { type: string; payload: { kind: string; message: string } }
            | undefined;
        expect(dispatched?.type).toBe("ui/addToast");
        expect(dispatched?.payload.kind).toBe("error");
        // Error is also reported for observability.
        expect(reportErrorMock).toHaveBeenCalled();

        fetchSpy.mockRestore();
    });

    it("handleViewTextFile opens the modal with the cached content and reuses it on subsequent calls", async () => {
        const blob = new Blob(["preview"]);
        getBlobMock.mockResolvedValue(blob);

        const { result } = renderHook(() =>
            useTextFilePreview({ messageId: "m1", textFileUrl: VALID_URL }),
        );

        await act(async () => {
            await result.current.handleViewTextFile();
        });

        await waitFor(() => {
            expect(result.current.textFileModalOpen).toBe(true);
            expect(result.current.textFileContent).toBe("preview");
        });
        expect(getBlobMock).toHaveBeenCalledTimes(1);

        act(() => {
            result.current.closeTextFileModal();
        });
        expect(result.current.textFileModalOpen).toBe(false);

        await act(async () => {
            await result.current.handleViewTextFile();
        });
        expect(result.current.textFileModalOpen).toBe(true);
        // Cached — no second fetch.
        expect(getBlobMock).toHaveBeenCalledTimes(1);
    });

    it("handleViewTextFile surfaces a failure message in the modal when fetching fails", async () => {
        getBlobMock.mockRejectedValue(new Error("boom"));
        const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(
            new Error("boom"),
        );

        const { result } = renderHook(() =>
            useTextFilePreview({ messageId: "m1", textFileUrl: VALID_URL }),
        );

        await act(async () => {
            await result.current.handleViewTextFile();
        });

        await waitFor(() => {
            expect(result.current.textFileModalOpen).toBe(true);
            expect(result.current.textFileContent).toMatch(/失敗/);
        });

        fetchSpy.mockRestore();
    });

    it("ensureFullText returns the cached value without a refetch when it has been loaded", async () => {
        const blob = new Blob(["cached"]);
        getBlobMock.mockResolvedValue(blob);

        const { result } = renderHook(() =>
            useTextFilePreview({ messageId: "m1", textFileUrl: VALID_URL }),
        );

        let first: string | null = null;
        await act(async () => {
            first = await result.current.ensureFullText();
        });
        expect(first).toBe("cached");

        let second: string | null = null;
        await act(async () => {
            second = await result.current.ensureFullText();
        });
        expect(second).toBe("cached");
        expect(getBlobMock).toHaveBeenCalledTimes(1);
    });

    it("ensureFullText returns null when no textFileUrl is provided", async () => {
        const { result } = renderHook(() =>
            useTextFilePreview({ messageId: "m1", textFileUrl: undefined }),
        );

        let value: string | null = "sentinel";
        await act(async () => {
            value = await result.current.ensureFullText();
        });
        expect(value).toBeNull();
        expect(getBlobMock).not.toHaveBeenCalled();
    });
});
