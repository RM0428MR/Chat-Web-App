import { useCallback, useState } from "react";
import { ref as storageRef, getBlob } from "firebase/storage";
import { storage } from "../firebase";
import { useAppDispatch } from "../app/hooks";
import { addToast } from "../features/uiSlice";
import { reportError } from "../utils/reportError";
import { triggerDownload } from "../utils/triggerDownload";

export const isSafeAttachmentUrl = (url: string): boolean => {
    try {
        const parsed = new URL(url);
        if (parsed.protocol === "https:") return true;
        // Storage Emulator (firebase emulators) は http のループバックで配信する。
        // firestore.rules の isValidAttachmentUrl と揃えて、E2E 実行時にも
        // download / preview ボタンが enabled になるようにする。
        if (parsed.protocol === "http:") {
            return parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
        }
        return false;
    } catch {
        return false;
    }
};

type UseTextFilePreviewArgs = {
    messageId: string;
    textFileUrl?: string;
};

type UseTextFilePreviewResult = {
    textExpanded: boolean;
    fullText: string | null;
    fullTextLoading: boolean;
    textFileContent: string | null;
    textFileModalOpen: boolean;
    closeTextFileModal: () => void;
    handleExpandToggle: () => void;
    handleViewTextFile: () => Promise<void>;
    handleDownload: (url: string, filename: string) => Promise<void>;
    /** 編集時に「最新の全文」を返す。API 呼び出しが必要な場合は ensure 内で実行する */
    ensureFullText: () => Promise<string | null>;
};

type ResolveTextContentOptions = {
    url?: string;
    cachedValue: string | null;
    context: "fetchFullText" | "handleViewTextFile" | "ensureFullText";
    onLoaded?: (text: string) => void;
    fallbackText?: string;
};

/**
 * `textFileUrl` に退避された長文メッセージ本文の取得・キャッシュと、
 * 添付ファイルの安全なダウンロードをまとめる。
 *
 * - Storage `getBlob` → 失敗時は `fetch` にフォールバック
 * - 取得結果は `fullText` / `textFileContent` にキャッシュして再取得を抑える
 */
export function useTextFilePreview({
    messageId,
    textFileUrl,
}: UseTextFilePreviewArgs): UseTextFilePreviewResult {
    const dispatch = useAppDispatch();
    const [textExpanded, setTextExpanded] = useState(false);
    const [fullText, setFullText] = useState<string | null>(null);
    const [fullTextLoading, setFullTextLoading] = useState(false);
    const [textFileContent, setTextFileContent] = useState<string | null>(null);
    const [textFileModalOpen, setTextFileModalOpen] = useState(false);

    const getFileBlob = useCallback(
        async (url: string) => {
            if (!isSafeAttachmentUrl(url)) {
                throw new Error("invalid attachment url");
            }
            try {
                return await getBlob(storageRef(storage, url));
            } catch (err) {
                reportError(err, "useTextFilePreview.getFileBlob.storage", {
                    messageId,
                    url,
                });
                const res = await fetch(url);
                if (!res.ok) {
                    throw new Error(`failed to fetch file: ${res.status}`);
                }
                return res.blob();
            }
        },
        [messageId],
    );

    const fetchTextContent = useCallback(
        async (url: string) => {
            const blob = await getFileBlob(url);
            return blob.text();
        },
        [getFileBlob],
    );

    const resolveTextContent = useCallback(
        async ({
            url,
            cachedValue,
            context,
            onLoaded,
            fallbackText,
        }: ResolveTextContentOptions): Promise<string | null> => {
            if (!url) return null;
            if (cachedValue !== null) return cachedValue;

            try {
                const text = await fetchTextContent(url);
                onLoaded?.(text);
                return text;
            } catch (err) {
                reportError(err, `useTextFilePreview.${context}`, {
                    messageId,
                    textFileUrl: url,
                });
                if (fallbackText === undefined) {
                    return null;
                }
                onLoaded?.(fallbackText);
                return fallbackText;
            }
        },
        [fetchTextContent, messageId],
    );

    const fetchFullText = useCallback(async () => {
        if (!textFileUrl || fullText !== null) return;
        setFullTextLoading(true);
        try {
            await resolveTextContent({
                url: textFileUrl,
                cachedValue: fullText,
                context: "fetchFullText",
                onLoaded: setFullText,
                fallbackText: "全文の取得に失敗しました。",
            });
        } finally {
            setFullTextLoading(false);
        }
    }, [textFileUrl, fullText, resolveTextContent]);

    const handleExpandToggle = useCallback(() => {
        if (!textExpanded && fullText === null) {
            fetchFullText();
        }
        setTextExpanded((prev) => !prev);
    }, [textExpanded, fullText, fetchFullText]);

    const handleViewTextFile = useCallback(async () => {
        if (!textFileUrl) return;
        const text = await resolveTextContent({
            url: textFileUrl,
            cachedValue: textFileContent,
            context: "handleViewTextFile",
            onLoaded: setTextFileContent,
            fallbackText: "ファイルの取得に失敗しました。",
        });
        if (text !== null) {
            setTextFileModalOpen(true);
        }
    }, [textFileUrl, textFileContent, resolveTextContent]);

    const handleDownload = useCallback(
        async (url: string, filename: string) => {
            try {
                const blob = await getFileBlob(url);
                const blobUrl = URL.createObjectURL(blob);
                triggerDownload(blobUrl, filename, { revokeAfter: true });
            } catch (err) {
                reportError(err, "useTextFilePreview.handleDownload", {
                    messageId,
                    filename,
                    url,
                });
                // 失敗時に `target=_blank` で開く旧フォールバックは撤去した。
                // Storage の CORS 不備でブラウザにナビゲートさせると「保存したつもりが
                // 別タブが開く」という明確に壊れた UX になるため、代わりにトーストで
                // 失敗を伝える。CORS を直せば本来の blob ダウンロードが成功する。
                dispatch(
                    addToast({
                        kind: "error",
                        message: "ファイルのダウンロードに失敗しました。時間をおいて再度お試しください。",
                    }),
                );
            }
        },
        [messageId, getFileBlob, dispatch],
    );

    const ensureFullText = useCallback(async () => {
        return resolveTextContent({
            url: textFileUrl,
            cachedValue: fullText,
            context: "ensureFullText",
            onLoaded: setFullText,
        });
    }, [textFileUrl, fullText, resolveTextContent]);

    const closeTextFileModal = useCallback(() => {
        setTextFileModalOpen(false);
    }, []);

    return {
        textExpanded,
        fullText,
        fullTextLoading,
        textFileContent,
        textFileModalOpen,
        closeTextFileModal,
        handleExpandToggle,
        handleViewTextFile,
        handleDownload,
        ensureFullText,
    };
}
