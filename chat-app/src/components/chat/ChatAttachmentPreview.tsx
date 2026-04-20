import { memo } from "react";
import CloseIcon from "@mui/icons-material/Close";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import type { FileWithPreview } from "../../hooks/useFileUpload";
import { formatFileSize } from "../../utils/formatFileSize";

type ChatAttachmentPreviewProps = {
    pendingFiles: FileWithPreview[];
    uploading: boolean;
    progress: number;
    uploadError: string | null;
    onRemove: (id: string) => void;
};

export const ChatAttachmentPreview = memo(
    ({ pendingFiles, uploading, progress, uploadError, onRemove }: ChatAttachmentPreviewProps) => {
        return (
            <>
                {pendingFiles.length > 0 && (
                    <div className="chatFilePreview">
                        {pendingFiles.map((f) => (
                            <div key={f.id} className="chatFilePreviewItem">
                                {f.previewUrl ? (
                                    <img
                                        src={f.previewUrl}
                                        alt={f.file.name}
                                        className="chatFilePreviewThumb"
                                    />
                                ) : (
                                    <InsertDriveFileIcon className="chatFilePreviewIcon" />
                                )}
                                <div className="chatFilePreviewInfo">
                                    <span className="chatFilePreviewName">
                                        {f.file.name}
                                    </span>
                                    <span className="chatFilePreviewSize">
                                        {formatFileSize(f.file.size)}
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    className="chatFilePreviewRemove"
                                    onClick={() => onRemove(f.id)}
                                    aria-label={`${f.file.name}を削除`}
                                >
                                    <CloseIcon fontSize="small" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                {uploading && (
                    <div className="chatUploadProgress">
                        <div
                            className="chatUploadProgressBar"
                            style={{ width: `${progress}%` }}
                        />
                        <span className="chatUploadProgressText">
                            アップロード中… {progress}%
                        </span>
                    </div>
                )}

                {uploadError && (
                    <div className="chatSendError" role="alert">
                        <p>{uploadError}</p>
                    </div>
                )}
            </>
        );
    },
);
