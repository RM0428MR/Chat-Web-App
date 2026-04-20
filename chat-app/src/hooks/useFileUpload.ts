import { useState, useCallback } from "react";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { storage } from "../firebase";
import { Attachment } from "../Types";
import { reportError } from "../utils/reportError";
import {
    ALLOWED_ATTACHMENT_MIME_TYPES,
    MAX_ATTACHMENT_FILES,
    MAX_ATTACHMENT_SIZE,
} from "../constants/upload";
import { storagePaths } from "../constants/storagePaths";

const MAX_ATTACHMENT_SIZE_MB = Math.round(MAX_ATTACHMENT_SIZE / (1024 * 1024));

export type FileWithPreview = {
    file: File;
    previewUrl: string | null; // data URL for images
    id: string; // unique identifier for removal
};

type UseFileUploadReturn = {
    uploadFiles: (channelId: string, files: FileWithPreview[]) => Promise<Attachment[]>;
    uploading: boolean;
    progress: number;
    error: string | null;
    validateFiles: (files: FileList | File[]) => { valid: FileWithPreview[]; errors: string[] };
};

export const useFileUpload = (): UseFileUploadReturn => {
    const [uploading, setUploading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [error, setError] = useState<string | null>(null);

    const validateFiles = useCallback(
        (files: FileList | File[]): { valid: FileWithPreview[]; errors: string[] } => {
            const fileArray = Array.from(files);
            const errors: string[] = [];
            const valid: FileWithPreview[] = [];

            if (fileArray.length > MAX_ATTACHMENT_FILES) {
                errors.push(
                    `一度に添付できるファイルは最大${MAX_ATTACHMENT_FILES}件です。`,
                );
                return { valid: [], errors };
            }

            for (const file of fileArray) {
                if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(file.type)) {
                    errors.push(
                        `「${file.name}」は許可されていないファイル形式です。画像(JPG, PNG, GIF, WebP)、PDF、テキストファイルのみ添付できます。`
                    );
                    continue;
                }

                if (file.size > MAX_ATTACHMENT_SIZE) {
                    errors.push(
                        `「${file.name}」のサイズが上限(${MAX_ATTACHMENT_SIZE_MB}MB)を超えています。`
                    );
                    continue;
                }

                const isImage = file.type.startsWith("image/");
                valid.push({
                    file,
                    previewUrl: isImage ? URL.createObjectURL(file) : null,
                    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
                });
            }

            return { valid, errors };
        },
        []
    );

    const uploadFiles = useCallback(
        async (channelId: string, files: FileWithPreview[]): Promise<Attachment[]> => {
            if (files.length === 0) return [];

            setUploading(true);
            setProgress(0);
            setError(null);

            const totalSize = files.reduce((sum, f) => sum + f.file.size, 0);
            let uploadedSize = 0;
            const attachments: Attachment[] = [];

            try {
                for (const { file } of files) {
                    const timestamp = Date.now();
                    const storagePath = storagePaths.channelAttachment(
                        channelId,
                        `${timestamp}_${file.name}`,
                    );
                    const storageRef = ref(storage, storagePath);

                    const uploadedAttachment = await new Promise<Attachment>(
                        (resolve, reject) => {
                            const task = uploadBytesResumable(storageRef, file, {
                                contentType: file.type,
                            });

                            task.on(
                                "state_changed",
                                (snapshot) => {
                                    const fileProgress = snapshot.bytesTransferred;
                                    const currentTotal = uploadedSize + fileProgress;
                                    setProgress(
                                        Math.round((currentTotal / totalSize) * 100)
                                    );
                                },
                                (err) => reject(err),
                                async () => {
                                    const url = await getDownloadURL(task.snapshot.ref);
                                    resolve({
                                        name: file.name,
                                        url,
                                        type: file.type,
                                        size: file.size,
                                    });
                                }
                            );
                        }
                    );

                    uploadedSize += file.size;
                    attachments.push(uploadedAttachment);
                }

                setProgress(100);
                return attachments;
            } catch (err) {
                reportError(err, "useFileUpload.uploadFiles", {
                    channelId,
                    fileCount: files.length,
                });
                setError("ファイルのアップロードに失敗しました。");
                throw err;
            } finally {
                setUploading(false);
            }
        },
        []
    );

    return { uploadFiles, uploading, progress, error, validateFiles };
};
