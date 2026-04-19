import { memo, useState, useCallback, useMemo, useRef, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import "./ChatMessage.scss";
import { Avatar } from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import PushPinIcon from "@mui/icons-material/PushPin";
import ReplyIcon from "@mui/icons-material/Reply";
import DescriptionIcon from "@mui/icons-material/Description";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import DownloadIcon from "@mui/icons-material/Download";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { ref as storageRef, getBlob } from "firebase/storage";
import { MessageDocument } from "../../Types";
import { storage } from "../../firebase";
import ReactionPicker from "./ReactionPicker";
import ReactionBar from "./ReactionBar";
import MentionText from "./MentionText";
import useReactions from "../../hooks/useReactions";
import { useAppSelector } from "../../app/hooks";
import { reportError } from "../../utils/reportError";
import { formatFileSize } from "../../utils/formatFileSize";
import { triggerDownload } from "../../utils/triggerDownload";
import Modal from "../modal/Modal";

const isSafeAttachmentUrl = (url: string) => {
    try {
        const parsed = new URL(url);
        return parsed.protocol === "https:";
    } catch {
        return false;
    }
};

type Props = {
    message: MessageDocument;
    isOwn: boolean;
    onEdit: (message: MessageDocument, newText: string) => void;
    onDelete: (message: MessageDocument) => void;
    onPin: (messageId: string, pinned: boolean) => void;
    onReply: (message: MessageDocument) => void;
};

const ChatMessage = memo(({ message: doc, isOwn, onEdit, onDelete, onPin, onReply }: Props) => {
    const [editing, setEditing] = useState(false);
    const [editText, setEditText] = useState(doc.text);
    const [editLoading, setEditLoading] = useState(false);
    const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
    const [textExpanded, setTextExpanded] = useState(false);
    const [fullText, setFullText] = useState<string | null>(null);
    const [fullTextLoading, setFullTextLoading] = useState(false);
    const [textFileContent, setTextFileContent] = useState<string | null>(null);
    const [textFileModalOpen, setTextFileModalOpen] = useState(false);
    const [revealedSpoilers, setRevealedSpoilers] = useState<Set<string>>(new Set());
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const lightboxImageRef = useRef<HTMLImageElement>(null);
    const channelId = useAppSelector((state) => state.channel.channelId);
    const user = useAppSelector((state) => state.user.user);
    const { reactions, toggleReaction } = useReactions(channelId, doc.id, doc.reactions);

    const markdownComponents = useMemo(() => ({
        a: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { children?: ReactNode }) => (
            <a {...props} target="_blank" rel="noopener noreferrer">
                {children}
            </a>
        ),
        p: ({ children, ...props }: React.HTMLAttributes<HTMLParagraphElement> & { children?: ReactNode }) => (
            <p {...props}>
                <MentionText>{children}</MentionText>
            </p>
        ),
        li: ({ children, ...props }: React.LiHTMLAttributes<HTMLLIElement> & { children?: ReactNode }) => (
            <li {...props}>
                <MentionText>{children}</MentionText>
            </li>
        ),
    }), []);

    const formattedTimestamp = doc.createdAt
        ? doc.createdAt.toDate().toLocaleString("ja-JP")
        : "";

    const isoTimestamp = doc.createdAt
        ? doc.createdAt.toDate().toISOString()
        : undefined;

    const getFileBlob = useCallback(async (url: string) => {
        if (!isSafeAttachmentUrl(url)) {
            throw new Error("invalid attachment url");
        }
        try {
            return await getBlob(storageRef(storage, url));
        } catch (err) {
            reportError(err, "ChatMessage.getFileBlob.storage", {
                messageId: doc.id,
                url,
            });
            const res = await fetch(url);
            if (!res.ok) {
                throw new Error(`failed to fetch file: ${res.status}`);
            }
            return res.blob();
        }
    }, [doc.id]);

    const fetchTextContent = useCallback(async (url: string) => {
        const blob = await getFileBlob(url);
        return blob.text();
    }, [getFileBlob]);

    const fetchFullText = useCallback(async () => {
        if (!doc.textFileUrl || fullText !== null) return;
        setFullTextLoading(true);
        try {
            const text = await fetchTextContent(doc.textFileUrl);
            setFullText(text);
        } catch (err) {
            reportError(err, "ChatMessage.fetchFullText", {
                messageId: doc.id,
                textFileUrl: doc.textFileUrl,
            });
            setFullText("全文の取得に失敗しました。");
        } finally {
            setFullTextLoading(false);
        }
    }, [doc.textFileUrl, fetchTextContent, fullText]);

    const handleExpandToggle = useCallback(() => {
        if (!textExpanded && fullText === null) {
            fetchFullText();
        }
        setTextExpanded((prev) => !prev);
    }, [textExpanded, fullText, fetchFullText]);

    const handleViewTextFile = useCallback(async () => {
        if (!doc.textFileUrl) return;
        if (textFileContent !== null) {
            setLightboxUrl(null);
            setTextFileModalOpen(true);
            return;
        }
        try {
            const text = await fetchTextContent(doc.textFileUrl);
            setTextFileContent(text);
            setTextFileModalOpen(true);
        } catch (err) {
            reportError(err, "ChatMessage.handleViewTextFile", {
                messageId: doc.id,
                textFileUrl: doc.textFileUrl,
            });
            setTextFileContent("ファイルの取得に失敗しました。");
            setTextFileModalOpen(true);
        }
    }, [doc.textFileUrl, fetchTextContent, textFileContent]);

    const handleDownload = useCallback(async (url: string, filename: string) => {
        try {
            const blob = await getFileBlob(url);
            const blobUrl = URL.createObjectURL(blob);
            triggerDownload(blobUrl, filename, { revokeAfter: true });
        } catch (err) {
            reportError(err, "ChatMessage.handleDownload", {
                messageId: doc.id,
                filename,
                url,
            });
            if (!isSafeAttachmentUrl(url)) {
                return;
            }
            triggerDownload(url, filename, { openInNewTab: true });
        }
    }, [doc.id, getFileBlob]);

    const handleEditSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = editText.trim();
        const originalText = doc.textFileUrl ? fullText ?? doc.text : doc.text;
        if (trimmed && trimmed !== originalText) {
            onEdit(doc, trimmed);
        }
        setEditing(false);
    };

    const handleEditKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Escape") {
            setEditText(doc.text);
            setEditing(false);
        }
    };

    const handleStartEditing = useCallback(async () => {
        if (editing || editLoading) return;

        if (!doc.textFileUrl) {
            setEditText(doc.text);
            setEditing(true);
            return;
        }

        setEditLoading(true);
        try {
            const nextText = fullText ?? await fetchTextContent(doc.textFileUrl);
            setFullText(nextText);
            setEditText(nextText);
        } catch (err) {
            reportError(err, "ChatMessage.handleStartEditing", {
                messageId: doc.id,
                textFileUrl: doc.textFileUrl,
            });
            setEditText(doc.text);
        } finally {
            setEditLoading(false);
            setEditing(true);
        }
    }, [doc.text, doc.textFileUrl, editLoading, editing, fetchTextContent, fullText]);

    if (doc.deleted) {
        return null;
    }

    return (
        <article className="message" data-message-id={doc.id}>
            <Avatar
                src={doc.author.photoUrl ?? undefined}
                alt={doc.author.displayName}
            />
            <div className="messageInfo">
                <h4>
                    {doc.author.displayName}
                    <time className="messageTimestamp" dateTime={isoTimestamp}>
                        {formattedTimestamp}
                    </time>
                    {doc.edited && (
                        <span className="messageEdited">（編集済み）</span>
                    )}
                    {doc.pinned && (
                        <span className="messagePinned">
                            <PushPinIcon style={{ fontSize: 12 }} />
                            ピン留め済み
                        </span>
                    )}
                </h4>
                {editing ? (
                    <form onSubmit={handleEditSubmit} className="messageEditForm">
                        <textarea
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            onKeyDown={(e) => {
                                const isComposing =
                                    e.nativeEvent.isComposing || e.keyCode === 229;
                                if (e.key === "Enter" && !e.shiftKey && !isComposing) {
                                    e.preventDefault();
                                    handleEditSubmit(e);
                                }
                                handleEditKeyDown(e);
                            }}
                            autoFocus
                            rows={3}
                            aria-label="メッセージを編集"
                        />
                        <div className="messageEditActions">
                            <button type="submit" className="messageEditSave">
                                保存
                            </button>
                            <button
                                type="button"
                                className="messageEditCancel"
                                onClick={() => {
                                    setEditText(doc.text);
                                    setEditing(false);
                                }}
                            >
                                キャンセル
                            </button>
                        </div>
                    </form>
                ) : (
                    <>
                        {doc.replyTo && (
                            <div className="messageReply" aria-label="返信元メッセージ">
                                <span className="messageReplyAuthor">
                                    {doc.replyTo.authorDisplayName}
                                </span>
                                <p>
                                    {doc.replyTo.deleted
                                        ? "このメッセージは削除されました"
                                        : doc.replyTo.text}
                                </p>
                            </div>
                        )}
                        {doc.textFileUrl ? (
                            <div className="messageTextFile">
                                <div
                                    className={`messageTextFilePreview${textExpanded ? " messageTextFilePreview--expanded" : ""}`}
                                >
                                    <div className="messageMarkdown messageMarkdown--compact">
                                        <ReactMarkdown
                                            remarkPlugins={[remarkGfm, remarkBreaks]}
                                            components={markdownComponents}
                                        >
                                            {textExpanded && fullText ? fullText : doc.text}
                                        </ReactMarkdown>
                                    </div>
                                    {textExpanded && fullTextLoading && (
                                        <p className="messageTextFileLoading">読み込み中...</p>
                                    )}
                                </div>
                                <div className="messageTextFileToolbar">
                                    <button
                                        type="button"
                                        className="messageTextFileToggle"
                                        onClick={handleExpandToggle}
                                        aria-expanded={textExpanded}
                                        aria-label={textExpanded ? "全文を折りたたむ" : "全文を展開"}
                                        title={textExpanded ? "折りたたむ" : "全文を展開"}
                                    >
                                        {textExpanded ? (
                                            <ExpandLessIcon fontSize="small" />
                                        ) : (
                                            <ExpandMoreIcon fontSize="small" />
                                        )}
                                    </button>
                                    <div className="messageTextFileMeta" aria-hidden="true">
                                        <DescriptionIcon fontSize="small" />
                                        <div className="messageTextFileMetaText">
                                            <span className="messageTextFileName">message.txt</span>
                                            <span className="messageTextFileCaption">長文メッセージ</span>
                                        </div>
                                    </div>
                                    <div className="messageTextFileActions">
                                        <button
                                            type="button"
                                            className="messageTextFileIconButton"
                                            onClick={handleViewTextFile}
                                            aria-label="ファイルを表示"
                                            title="ファイルを表示"
                                        >
                                            <VisibilityOutlinedIcon fontSize="small" />
                                        </button>
                                        <button
                                            type="button"
                                            className="messageTextFileIconButton"
                                            onClick={() => {
                                                if (!doc.textFileUrl) return;
                                                handleDownload(doc.textFileUrl, "message.txt");
                                            }}
                                            aria-label="message.txt をダウンロード"
                                            title="ダウンロード"
                                        >
                                            <DownloadIcon fontSize="small" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="messageMarkdown">
                                <ReactMarkdown
                                    remarkPlugins={[remarkGfm, remarkBreaks]}
                                    components={markdownComponents}
                                >
                                    {doc.text}
                                </ReactMarkdown>
                            </div>
                        )}
                    </>
                )}
                {doc.attachments && doc.attachments.length > 0 && (
                    <div className="messageAttachments">
                        {doc.attachments.map((att) => {
                            const isSpoiler = att.spoiler === true;
                            const isRevealed = revealedSpoilers.has(att.url);
                            const hasSafeUrl = isSafeAttachmentUrl(att.url);

                            if (att.type.startsWith("image/")) {
                                const handleImageClick = () => {
                                    if (!hasSafeUrl) {
                                        return;
                                    }
                                    if (isSpoiler && !isRevealed) {
                                        setRevealedSpoilers((prev) => new Set(prev).add(att.url));
                                    } else {
                                        setLightboxUrl(att.url);
                                    }
                                };

                                return (
                                    <div key={att.url} className="messageAttachmentWrapper">
                                        <button
                                            type="button"
                                            className={`messageAttachmentImage${isSpoiler ? ` messageAttachmentSpoiler${isRevealed ? " messageAttachmentSpoiler--revealed" : ""}` : ""}`}
                                            onClick={handleImageClick}
                                            aria-label={isSpoiler && !isRevealed ? `${att.name} (ネタバレ - クリックで表示)` : `${att.name} を拡大表示`}
                                            disabled={!hasSafeUrl}
                                        >
                                            {hasSafeUrl ? (
                                                <img src={att.url} alt={att.name} />
                                            ) : (
                                                <span className="messageAttachmentSpoilerLabel">
                                                    無効な添付 URL
                                                </span>
                                            )}
                                            {isSpoiler && !isRevealed && (
                                                <span className="messageAttachmentSpoilerLabel">
                                                    ネタバレ注意
                                                </span>
                                            )}
                                        </button>
                                        <button
                                            type="button"
                                            className="messageAttachmentDownload"
                                            onClick={() => handleDownload(att.url, att.name)}
                                            aria-label={`${att.name} をダウンロード`}
                                            disabled={!hasSafeUrl}
                                        >
                                            <DownloadIcon fontSize="small" />
                                        </button>
                                    </div>
                                );
                            }

                            return (
                                <div key={att.url} className="messageAttachmentFile">
                                    <InsertDriveFileIcon fontSize="small" />
                                    <span className="messageAttachmentFileName">
                                        {isSpoiler && !isRevealed ? (
                                            <button
                                                type="button"
                                                className="messageAttachmentSpoilerReveal"
                                                onClick={() => setRevealedSpoilers((prev) => new Set(prev).add(att.url))}
                                            >
                                                ネタバレファイル
                                            </button>
                                        ) : att.name}
                                    </span>
                                    <span className="messageAttachmentFileSize">
                                        {formatFileSize(att.size)}
                                    </span>
                                    <button
                                        type="button"
                                        className="messageAttachmentDownload"
                                        onClick={() => handleDownload(att.url, att.name)}
                                        aria-label={`${att.name} をダウンロード`}
                                        disabled={!hasSafeUrl}
                                    >
                                        <DownloadIcon fontSize="small" />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
                <ReactionBar
                    reactions={reactions}
                    currentUserId={user?.uid ?? ""}
                    onToggle={toggleReaction}
                />
            </div>
            {!editing && (
                <div className="messageActions">
                    <ReactionPicker onSelect={toggleReaction} />
                    <button
                        className="messageActionButton"
                        onClick={() => onReply(doc)}
                        aria-label="メッセージに返信"
                        type="button"
                    >
                        <ReplyIcon fontSize="small" />
                    </button>
                    <button
                        className={`messageActionButton${doc.pinned ? " messageActionButton--active" : ""}`}
                        onClick={() => onPin(doc.id, !doc.pinned)}
                        aria-label={doc.pinned ? "ピン留めを解除" : "ピン留めする"}
                        type="button"
                    >
                        <PushPinIcon fontSize="small" />
                    </button>
                    {isOwn && (
                        <>
                            <button
                                className="messageActionButton"
                                onClick={handleStartEditing}
                                aria-label={editLoading ? "メッセージ全文を読み込み中" : "メッセージを編集"}
                                type="button"
                                disabled={editLoading}
                            >
                                <EditIcon fontSize="small" />
                            </button>
                            <button
                                className="messageActionButton"
                                onClick={() => setConfirmingDelete(true)}
                                aria-label="メッセージを削除"
                                type="button"
                            >
                                <DeleteIcon fontSize="small" />
                            </button>
                            {confirmingDelete && (
                                <div className="messageDeleteConfirm">
                                    <p className="messageDeleteConfirmText">このメッセージを削除しますか？</p>
                                    <div className="messageDeleteConfirmActions">
                                        <button
                                            className="messageDeleteConfirmCancel"
                                            onClick={() => setConfirmingDelete(false)}
                                            type="button"
                                        >
                                            キャンセル
                                        </button>
                                        <button
                                            className="messageDeleteConfirmDelete"
                                            onClick={() => {
                                                setConfirmingDelete(false);
                                                onDelete(doc);
                                            }}
                                            type="button"
                                        >
                                            削除
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}
            <Modal
                open={lightboxUrl !== null}
                title="画像プレビュー"
                onClose={() => setLightboxUrl(null)}
                initialFocusRef={lightboxImageRef}
                size="xl"
            >
                {lightboxUrl && (
                    <img
                        ref={lightboxImageRef}
                        src={lightboxUrl}
                        alt="拡大画像"
                        tabIndex={-1}
                        className="messageLightboxImage"
                    />
                )}
            </Modal>
            <Modal
                open={textFileModalOpen}
                title="message.txt"
                onClose={() => setTextFileModalOpen(false)}
                size="lg"
            >
                <pre className="messageTextFileModalBody">{textFileContent ?? ""}</pre>
            </Modal>
        </article>
    );
});

ChatMessage.displayName = "ChatMessage";

export default ChatMessage;
