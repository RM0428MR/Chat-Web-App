import { memo, useCallback, useState, useMemo, useRef, type ReactNode } from "react";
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
import { MessageDocument } from "../../Types";
import { ReactionPicker } from "./ReactionPicker";
import { ReactionBar } from "./ReactionBar";
import { MentionText } from "./MentionText";
import { useMessageEdit } from "../../hooks/useMessageEdit";
import { useTextFilePreview, isSafeAttachmentUrl } from "../../hooks/useTextFilePreview";
import { deriveReactions } from "../../utils/deriveReactions";
import { formatFileSize } from "../../utils/formatFileSize";
import { Modal } from "../modal/Modal";

type ChatMessageProps = {
    message: MessageDocument;
    isOwn: boolean;
    currentUserId: string;
    isHighlighted?: boolean;
    onToggleReaction: (messageId: string, emoji: string, hasReacted: boolean) => void;
    onEdit: (message: MessageDocument, newText: string) => void;
    onDelete: (message: MessageDocument) => void;
    onPin: (messageId: string, pinned: boolean) => void;
    onReply: (message: MessageDocument) => void;
};

export const ChatMessage = memo(({
    message: doc,
    isOwn,
    currentUserId,
    isHighlighted = false,
    onToggleReaction,
    onEdit,
    onDelete,
    onPin,
    onReply,
}: ChatMessageProps) => {
    const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
    const [revealedSpoilers, setRevealedSpoilers] = useState<Set<string>>(new Set());
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const lightboxImageRef = useRef<HTMLImageElement>(null);
    const reactions = useMemo(() => deriveReactions(doc.reactions), [doc.reactions]);
    const handleToggleReaction = useCallback(
        (emoji: string) => {
            const hasReacted =
                doc.reactions?.[currentUserId]?.includes(emoji) ?? false;
            onToggleReaction(doc.id, emoji, hasReacted);
        },
        [doc.id, doc.reactions, currentUserId, onToggleReaction],
    );
    const {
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
    } = useTextFilePreview({
        messageId: doc.id,
        textFileUrl: doc.textFileUrl,
    });
    const {
        editing,
        editText,
        editLoading,
        setEditText,
        handleEditSubmit,
        handleEditKeyDown,
        handleStartEditing,
        handleEditCancel,
    } = useMessageEdit({
        message: doc,
        onEdit,
        ensureFullText,
    });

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

    if (doc.deleted) {
        return null;
    }

    return (
        <article
            className={isHighlighted ? "message message--highlight" : "message"}
            data-message-id={doc.id}
        >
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
                                onClick={handleEditCancel}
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
                    currentUserId={currentUserId}
                    onToggle={handleToggleReaction}
                />
            </div>
            {!editing && (
                <div className="messageActions">
                    <ReactionPicker onSelect={handleToggleReaction} />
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
                onClose={closeTextFileModal}
                size="lg"
            >
                <pre className="messageTextFileModalBody">{textFileContent ?? ""}</pre>
            </Modal>
        </article>
    );
});

ChatMessage.displayName = "ChatMessage";
