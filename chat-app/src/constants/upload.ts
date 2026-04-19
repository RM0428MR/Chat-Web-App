/**
 * 添付ファイル/アップロード周りの共通定数。
 *
 * useFileUpload と useFileAttachments で同じ上限を二重に持つと、片方だけ
 * 変更した際に「バリデーションは許すのに選択時に拒否される」などの UX バグが起きる。
 * ここでまとめて参照する。
 */
export const MAX_ATTACHMENT_FILES = 5;
export const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;

export const ALLOWED_ATTACHMENT_TYPES: Record<string, string[]> = {
    "image/jpeg": [".jpg", ".jpeg"],
    "image/png": [".png"],
    "image/gif": [".gif"],
    "image/webp": [".webp"],
    "application/pdf": [".pdf"],
    "text/plain": [".txt"],
};

export const ALLOWED_ATTACHMENT_MIME_TYPES = new Set(
    Object.keys(ALLOWED_ATTACHMENT_TYPES),
);

/** `<input accept>` / `<input type="file">` に渡す、カンマ区切りの MIME 一覧。 */
export const ACCEPT_ATTACHMENT_MIME = Object.keys(ALLOWED_ATTACHMENT_TYPES).join(
    ",",
);
