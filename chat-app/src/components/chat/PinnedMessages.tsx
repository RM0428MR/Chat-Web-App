import { useEffect, useRef } from "react";
import "./PinnedMessages.scss";
import { Avatar } from "@mui/material";
import PushPinIcon from "@mui/icons-material/PushPin";
import CloseIcon from "@mui/icons-material/Close";
import type { MessageDocument } from "../../Types";

type PinnedMessagesProps = {
    pinnedMessages: MessageDocument[];
    loading: boolean;
    onUnpin: (messageId: string) => void;
    onClose: () => void;
    onNavigate: (messageId: string) => void;
};

const sliceGraphemes = (text: string, length: number) =>
    Array.from(text).slice(0, length).join("");

export const PinnedMessages = ({ pinnedMessages, loading, onUnpin, onClose, onNavigate }: PinnedMessagesProps) => {
    const rafRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (rafRef.current !== null) {
                cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
            }
        };
    }, []);

    return (
        <aside className="pinnedMessages" aria-label="ピン留めメッセージ">
            <div className="pinnedMessagesHeader">
                <PushPinIcon fontSize="small" />
                <h4>ピン留めメッセージ</h4>
                <button
                    className="pinnedMessagesClose"
                    onClick={onClose}
                    aria-label="パネルを閉じる"
                    type="button"
                >
                    <CloseIcon fontSize="small" />
                </button>
            </div>

            <div className="pinnedMessagesList">
                {loading && (
                    <p className="pinnedMessagesEmpty">読み込み中...</p>
                )}

                {!loading && pinnedMessages.length === 0 && (
                    <p className="pinnedMessagesEmpty">
                        ピン留めされたメッセージはありません
                    </p>
                )}

                {pinnedMessages.map((msg) => (
                    <div key={msg.id} className="pinnedMessageItem">
                        <button
                            className="pinnedMessageNavigate"
                            onClick={() => {
                                onClose();
                                if (rafRef.current !== null) {
                                    cancelAnimationFrame(rafRef.current);
                                }
                                rafRef.current = requestAnimationFrame(() => {
                                    rafRef.current = null;
                                    onNavigate(msg.id);
                                });
                            }}
                            type="button"
                            aria-label={`メッセージに移動: ${sliceGraphemes(msg.text, 50)}`}
                        >
                            <Avatar
                                src={msg.author.photoUrl ?? undefined}
                                alt={msg.author.displayName}
                                sx={{ width: 28, height: 28 }}
                            />
                            <div className="pinnedMessageContent">
                                <span className="pinnedMessageAuthor">
                                    {msg.author.displayName}
                                </span>
                                <p className="pinnedMessageText">{msg.text}</p>
                            </div>
                        </button>
                        <button
                            className="pinnedMessageUnpin"
                            onClick={() => onUnpin(msg.id)}
                            aria-label="ピン留めを解除"
                            type="button"
                        >
                            <PushPinIcon fontSize="small" />
                        </button>
                    </div>
                ))}
            </div>
        </aside>
    );
};
