import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const refMock = vi.hoisted(() => vi.fn((_s, path: string) => ({ path })));
const uploadBytesResumableMock = vi.hoisted(() => vi.fn());
const getDownloadURLMock = vi.hoisted(() => vi.fn());
const reportErrorMock = vi.hoisted(() => vi.fn());

vi.mock("firebase/storage", () => ({
    ref: refMock,
    uploadBytesResumable: uploadBytesResumableMock,
    getDownloadURL: getDownloadURLMock,
}));
vi.mock("../firebase", () => ({ storage: {} }));
vi.mock("../utils/reportError", () => ({ reportError: reportErrorMock }));

import { useFileUpload, type FileWithPreview } from "./useFileUpload";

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

type StateObserver = (snapshot: { bytesTransferred: number }) => void;
type ErrorObserver = (err: unknown) => void;
type CompleteObserver = () => void;

const buildUploadTask = (fileSize: number) => {
    let stateCb: StateObserver | null = null;
    let errorCb: ErrorObserver | null = null;
    let completeCb: CompleteObserver | null = null;
    const task = {
        on: vi.fn((_event, state, err, complete) => {
            stateCb = state;
            errorCb = err;
            completeCb = complete;
        }),
        snapshot: { ref: { __task: true, fileSize } },
    };
    return {
        task,
        triggerProgress: (bytes: number) => stateCb?.({ bytesTransferred: bytes }),
        triggerError: (err: unknown) => errorCb?.(err),
        triggerComplete: () => completeCb?.(),
    };
};

const makeItem = (name: string, size: number, type: string): FileWithPreview => ({
    file: new File([new Uint8Array(size)], name, { type }),
    previewUrl: null,
    id: name,
});

describe("useFileUpload.uploadFiles", () => {
    beforeEach(() => {
        refMock.mockClear();
        uploadBytesResumableMock.mockReset();
        getDownloadURLMock.mockReset();
        reportErrorMock.mockReset();
    });

    it("returns an empty array immediately when given no files", async () => {
        const { result } = renderHook(() => useFileUpload());
        const attachments = await result.current.uploadFiles("ch1", []);
        expect(attachments).toEqual([]);
        expect(uploadBytesResumableMock).not.toHaveBeenCalled();
    });

    it("uploads each file, reports progress and resolves with attachment metadata", async () => {
        const files = [makeItem("a.png", 1000, "image/png"), makeItem("b.pdf", 500, "application/pdf")];
        const upload1 = buildUploadTask(1000);
        const upload2 = buildUploadTask(500);

        uploadBytesResumableMock
            .mockReturnValueOnce(upload1.task)
            .mockReturnValueOnce(upload2.task);

        getDownloadURLMock
            .mockResolvedValueOnce("https://cdn/a.png")
            .mockResolvedValueOnce("https://cdn/b.pdf");

        const { result } = renderHook(() => useFileUpload());

        let uploadPromise: Promise<unknown> | null = null;
        act(() => {
            uploadPromise = result.current.uploadFiles("ch1", files);
        });

        await waitFor(() => expect(uploadBytesResumableMock).toHaveBeenCalledTimes(1));
        await act(async () => {
            upload1.triggerProgress(500);
        });
        expect(result.current.progress).toBeGreaterThan(0);
        expect(result.current.progress).toBeLessThanOrEqual(50);

        await act(async () => {
            upload1.triggerComplete();
        });

        await waitFor(() => expect(uploadBytesResumableMock).toHaveBeenCalledTimes(2));
        await act(async () => {
            upload2.triggerComplete();
        });

        const attachments = (await uploadPromise) as Array<{ name: string; url: string }>;
        expect(attachments.map((a) => a.url)).toEqual(["https://cdn/a.png", "https://cdn/b.pdf"]);
        expect(result.current.uploading).toBe(false);
        expect(result.current.progress).toBe(100);
        expect(refMock).toHaveBeenCalledWith({}, expect.stringContaining("channels/ch1/attachments/"));
    });

    it("surfaces a user-facing error and reports when an upload rejects", async () => {
        const files = [makeItem("evil.png", 100, "image/png")];
        const upload = buildUploadTask(100);
        uploadBytesResumableMock.mockReturnValue(upload.task);

        const { result } = renderHook(() => useFileUpload());

        let caught: unknown = null;
        act(() => {
            void result.current
                .uploadFiles("ch1", files)
                .catch((err) => {
                    caught = err;
                });
        });

        await waitFor(() => expect(uploadBytesResumableMock).toHaveBeenCalled());
        await act(async () => {
            upload.triggerError(new Error("permission-denied"));
        });

        await waitFor(() => expect(result.current.error).toBe("ファイルのアップロードに失敗しました。"));
        expect(reportErrorMock).toHaveBeenCalled();
        expect(result.current.uploading).toBe(false);
        expect(caught).toBeInstanceOf(Error);
    });

    it("toggles uploading=true while in-flight and resets to false on completion", async () => {
        const files = [makeItem("a.png", 200, "image/png")];
        const upload = buildUploadTask(200);
        uploadBytesResumableMock.mockReturnValue(upload.task);
        getDownloadURLMock.mockResolvedValue("https://cdn/a.png");

        const { result } = renderHook(() => useFileUpload());

        let uploadPromise: Promise<unknown> | null = null;
        act(() => {
            uploadPromise = result.current.uploadFiles("ch1", files);
        });

        await waitFor(() => expect(result.current.uploading).toBe(true));
        await act(async () => {
            upload.triggerComplete();
        });
        await uploadPromise;
        expect(result.current.uploading).toBe(false);
    });
});
