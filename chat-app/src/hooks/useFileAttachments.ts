import { useCallback, useState } from "react";
import { useAppDispatch } from "../app/hooks";
import { addToast } from "../features/uiSlice";
import type { FileWithPreview } from "./useFileUpload";
import { useFileUpload } from "./useFileUpload";
import { MAX_ATTACHMENT_FILES } from "../constants/upload";

type UseFileAttachmentsArgs = {
    channelId: string | null;
    uploading: boolean;
    validateFiles: ReturnType<typeof useFileUpload>["validateFiles"];
};

type UseFileAttachmentsResult = {
    pendingFiles: FileWithPreview[];
    clearPendingFiles: () => void;
    dragOver: boolean;
    appendFiles: (files: FileList | File[]) => void;
    removePendingFile: (id: string) => void;
    onFileInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onDragOver: (e: React.DragEvent) => void;
    onDragLeave: (e: React.DragEvent) => void;
    onDrop: (e: React.DragEvent) => void;
};

/**
 * 添付ファイルの状態とドラッグ&ドロップ/input ハンドラを集約する。
 * `uploadFiles` 呼び出しは利用側に残し、ここでは純粋に選択済みキューを管理する。
 */
export function useFileAttachments({
    channelId,
    uploading,
    validateFiles,
}: UseFileAttachmentsArgs): UseFileAttachmentsResult {
    const dispatch = useAppDispatch();
    const [pendingFiles, setPendingFiles] = useState<FileWithPreview[]>([]);
    const [dragOver, setDragOver] = useState(false);

    const appendFiles = useCallback(
        (files: FileList | File[]) => {
            const { valid, errors } = validateFiles(files);
            for (const err of errors) {
                dispatch(addToast({ kind: "error", message: err }));
            }
            if (valid.length === 0) return;
            setPendingFiles((prev) => {
                const combined = [...prev, ...valid];
                if (combined.length > MAX_ATTACHMENT_FILES) {
                    dispatch(
                        addToast({
                            kind: "error",
                            message: `一度に添付できるファイルは最大${MAX_ATTACHMENT_FILES}件です。`,
                        }),
                    );
                    return prev;
                }
                return combined;
            });
        },
        [validateFiles, dispatch],
    );

    const removePendingFile = useCallback((id: string) => {
        setPendingFiles((prev) => {
            const removed = prev.find((f) => f.id === id);
            if (removed?.previewUrl) {
                URL.revokeObjectURL(removed.previewUrl);
            }
            return prev.filter((f) => f.id !== id);
        });
    }, []);

    const clearPendingFiles = useCallback(() => {
        setPendingFiles((prev) => {
            for (const f of prev) {
                if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
            }
            return [];
        });
    }, []);

    const onFileInputChange = useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => {
            if (uploading) return;
            if (e.target.files && e.target.files.length > 0) {
                appendFiles(e.target.files);
            }
            e.target.value = "";
        },
        [uploading, appendFiles],
    );

    const onDragOver = useCallback(
        (e: React.DragEvent) => {
            e.preventDefault();
            if (channelId && !uploading) setDragOver(true);
        },
        [channelId, uploading],
    );

    const onDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setDragOver(false);
    }, []);

    const onDrop = useCallback(
        (e: React.DragEvent) => {
            e.preventDefault();
            setDragOver(false);
            if (!channelId || uploading) return;
            if (e.dataTransfer.files.length > 0) {
                appendFiles(e.dataTransfer.files);
            }
        },
        [channelId, uploading, appendFiles],
    );

    return {
        pendingFiles,
        clearPendingFiles,
        dragOver,
        appendFiles,
        removePendingFile,
        onFileInputChange,
        onDragOver,
        onDragLeave,
        onDrop,
    };
}
