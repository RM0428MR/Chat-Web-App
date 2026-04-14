import { memo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import "./ChatMessage.scss";
import { Avatar } from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import PushPinIcon from "@mui/icons-material/PushPin";
import DescriptionIcon from "@mui/icons-material/Description";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import { MessageDocument } from "../../Types";

const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
import ReactionPicker from "./ReactionPicker";
import ReactionBar from "./ReactionBar";
import useReactions from "../../hooks/useReactions";
import { useAppSelector } from "../../app/hooks";

type Props = {
    message: MessageDocument;
    isOwn: boolean;
    onEdit: (messageId: string, newText: string) => void;
    onDelete: (messageId: string) => void;
    onPin: (messageId: string, pinned: boolean) => void;
};

const ChatMessage = memo(({ message: doc, isOwn, onEdit, onDelete, onPin }: Props) => {
    const [editing, setEditing] = useState(false);
    const [editText, setEditText] = useState(doc.text);
    const channelId = useAppSelector((state) => state.channel.channelId);
    const user = useAppSelector((state) => state.user.user);
    const { reactions, toggleReaction } = useReactions(channelId, doc.id);

    const formattedTimestamp = doc.createdAt
        ? doc.createdAt.toDate().toLocaleString("ja-JP")
        : "";

    const isoTimestamp = doc.createdAt
        ? doc.createdAt.toDate().toISOString()
        : undefined;

    const handleEditSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = editText.trim();
        if (trimmed && trimmed !== doc.text) {
            onEdit(doc.id, trimmed);
        }
        setEditing(false);
    };

    const handleEditKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Escape") {
            setEditText(doc.text);
            setEditing(false);
        }
    };

    if (doc.deleted) {
        return (
            <article className="message message--deleted">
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
                    </h4>
                    <p className="messageDeleted">このメッセージは削除されました</p>
                </div>
            </article>
        );
    }

    return (
        <article className="message">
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
                        <input
                            type="text"
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            onKeyDown={handleEditKeyDown}
                            maxLength={2000}
                            autoFocus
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
                        <div className="messageMarkdown">
                            <ReactMarkdown
                                remarkPlugins={[remarkGfm]}
                                components={{
                                    // リンクを新しいタブで開く
                                    a: ({ children, ...props }) => (
                                        <a
                                            {...props}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            {children}
                                        </a>
                                    ),
                                }}
                            >
                                {doc.text}
                            </ReactMarkdown>
                        </div>
                        {doc.textFileUrl && (
                            <a
                                href={doc.textFileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="messageTextFileLink"
                            >
                                <DescriptionIcon fontSize="small" />
                                全文を表示
                            </a>
                        )}
                    </>
                )}
                {doc.attachments && doc.attachments.length > 0 && (
                    <div className="messageAttachments">
                        {doc.attachments.map((att, i) =>
                            att.type.startsWith("image/") ? (
                                <a
                                    key={i}
                                    href={att.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="messageAttachmentImage"
                                >
                                    <img src={att.url} alt={att.name} />
                                </a>
                            ) : (
                                <a
                                    key={i}
                                    href={att.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="messageAttachmentFile"
                                >
                                    <InsertDriveFileIcon fontSize="small" />
                                    <span className="messageAttachmentFileName">
                                        {att.name}
                                    </span>
                                    <span className="messageAttachmentFileSize">
                                        {formatFileSize(att.size)}
                                    </span>
                                </a>
                            )
                        )}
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
                                onClick={() => {
                                    setEditText(doc.text);
                                    setEditing(true);
                                }}
                                aria-label="メッセージを編集"
                                type="button"
                            >
                                <EditIcon fontSize="small" />
                            </button>
                            <button
                                className="messageActionButton"
                                onClick={() => onDelete(doc.id)}
                                aria-label="メッセージを削除"
                                type="button"
                            >
                                <DeleteIcon fontSize="small" />
                            </button>
                        </>
                    )}
                </div>
            )}
        </article>
    );
});

ChatMessage.displayName = "ChatMessage";

export default ChatMessage;
