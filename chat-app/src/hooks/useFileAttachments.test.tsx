import { renderHook, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FileWithPreview } from "./useFileUpload";

const dispatchMock = vi.hoisted(() => vi.fn());
vi.mock("../app/hooks", () => ({
    useAppDispatch: () => dispatchMock,
    useAppSelector: vi.fn(),
}));
vi.mock("../features/uiSlice", () => ({
    addToast: (payload: unknown) => ({ type: "ui/addToast", payload }),
}));

import { useFileAttachments } from "./useFileAttachments";

const makeValid = (name: string, previewUrl: string | null = null): FileWithPreview => ({
    file: new File([""], name),
    previewUrl,
    id: `id-${name}`,
});

describe("useFileAttachments", () => {
    beforeEach(() => {
        dispatchMock.mockReset();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("appends valid files returned by validateFiles", () => {
        const validateFiles = vi.fn(() => ({
            valid: [makeValid("a.png"), makeValid("b.png")],
            errors: [],
        }));
        const { result } = renderHook(() =>
            useFileAttachments({ channelId: "c1", uploading: false, validateFiles })
        );

        act(() => {
            result.current.appendFiles([new File([""], "a.png"), new File([""], "b.png")]);
        });

        expect(result.current.pendingFiles.map((f) => f.file.name)).toEqual(["a.png", "b.png"]);
        expect(dispatchMock).not.toHaveBeenCalled();
    });

    it("dispatches toasts for each validation error", () => {
        const validateFiles = vi.fn(() => ({
            valid: [],
            errors: ["oops-1", "oops-2"],
        }));
        const { result } = renderHook(() =>
            useFileAttachments({ channelId: "c1", uploading: false, validateFiles })
        );

        act(() => {
            result.current.appendFiles([new File([""], "x.bin")]);
        });

        expect(dispatchMock).toHaveBeenCalledTimes(2);
        expect(result.current.pendingFiles).toEqual([]);
    });

    it("rejects appends exceeding the 5-file ceiling and toasts", () => {
        const firstBatch = Array.from({ length: 4 }, (_, i) => makeValid(`f${i}.png`));
        const secondBatch = [makeValid("g.png"), makeValid("h.png")];

        const validateFiles = vi
            .fn()
            .mockReturnValueOnce({ valid: firstBatch, errors: [] })
            .mockReturnValueOnce({ valid: secondBatch, errors: [] });

        const { result } = renderHook(() =>
            useFileAttachments({ channelId: "c1", uploading: false, validateFiles })
        );

        act(() => {
            result.current.appendFiles([]);
        });
        expect(result.current.pendingFiles).toHaveLength(4);

        act(() => {
            result.current.appendFiles([]);
        });

        expect(result.current.pendingFiles).toHaveLength(4);
        expect(dispatchMock).toHaveBeenCalledTimes(1);
        const call = dispatchMock.mock.calls[0][0];
        expect(call.payload.message).toMatch(/最大5件/);
    });

    it("removes a pending file by id and revokes preview url", () => {
        const revokeSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
        const file = makeValid("img.png", "blob:preview-url");
        const validateFiles = vi.fn(() => ({ valid: [file], errors: [] }));

        const { result } = renderHook(() =>
            useFileAttachments({ channelId: "c1", uploading: false, validateFiles })
        );

        act(() => {
            result.current.appendFiles([]);
        });
        expect(result.current.pendingFiles).toHaveLength(1);

        act(() => {
            result.current.removePendingFile(file.id);
        });

        expect(result.current.pendingFiles).toEqual([]);
        expect(revokeSpy).toHaveBeenCalledWith("blob:preview-url");
    });

    it("clearPendingFiles empties the queue and revokes every preview", () => {
        const revokeSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
        const validateFiles = vi.fn(() => ({
            valid: [
                makeValid("a.png", "blob:a"),
                makeValid("b.png", "blob:b"),
                makeValid("c.png", null),
            ],
            errors: [],
        }));

        const { result } = renderHook(() =>
            useFileAttachments({ channelId: "c1", uploading: false, validateFiles })
        );

        act(() => {
            result.current.appendFiles([]);
        });
        act(() => {
            result.current.clearPendingFiles();
        });

        expect(result.current.pendingFiles).toEqual([]);
        expect(revokeSpy).toHaveBeenCalledTimes(2);
    });

    it("onDragOver sets dragOver true only when channel is active and not uploading", () => {
        const validateFiles = vi.fn(() => ({ valid: [], errors: [] }));

        const { result, rerender } = renderHook(
            ({ channelId, uploading }: { channelId: string | null; uploading: boolean }) =>
                useFileAttachments({ channelId, uploading, validateFiles }),
            { initialProps: { channelId: null as string | null, uploading: false } }
        );

        const e = { preventDefault: vi.fn() } as unknown as React.DragEvent;

        act(() => result.current.onDragOver(e));
        expect(result.current.dragOver).toBe(false);

        rerender({ channelId: "c1", uploading: true });
        act(() => result.current.onDragOver(e));
        expect(result.current.dragOver).toBe(false);

        rerender({ channelId: "c1", uploading: false });
        act(() => result.current.onDragOver(e));
        expect(result.current.dragOver).toBe(true);
    });

    it("onDrop appends dropped files only when active and not uploading", () => {
        const valid = [makeValid("dropped.png")];
        const validateFiles = vi.fn(() => ({ valid, errors: [] }));

        const { result } = renderHook(() =>
            useFileAttachments({ channelId: "c1", uploading: false, validateFiles })
        );

        const dropEvent = {
            preventDefault: vi.fn(),
            dataTransfer: { files: [new File([""], "dropped.png")] },
        } as unknown as React.DragEvent;

        act(() => result.current.onDrop(dropEvent));

        expect(result.current.pendingFiles).toHaveLength(1);
        expect(result.current.dragOver).toBe(false);
    });

    it("onFileInputChange clears the input value after appending", () => {
        const valid = [makeValid("picked.png")];
        const validateFiles = vi.fn(() => ({ valid, errors: [] }));

        const { result } = renderHook(() =>
            useFileAttachments({ channelId: "c1", uploading: false, validateFiles })
        );

        const input = { files: [new File([""], "picked.png")], value: "dummy" };
        const e = { target: input } as unknown as React.ChangeEvent<HTMLInputElement>;

        act(() => result.current.onFileInputChange(e));

        expect(result.current.pendingFiles).toHaveLength(1);
        expect(input.value).toBe("");
    });

    it("onFileInputChange is a no-op while uploading", () => {
        const validateFiles = vi.fn(() => ({ valid: [], errors: [] }));
        const { result } = renderHook(() =>
            useFileAttachments({ channelId: "c1", uploading: true, validateFiles })
        );

        const e = {
            target: { files: [new File([""], "x.png")], value: "y" },
        } as unknown as React.ChangeEvent<HTMLInputElement>;

        act(() => result.current.onFileInputChange(e));

        expect(validateFiles).not.toHaveBeenCalled();
    });
});
