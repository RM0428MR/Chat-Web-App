import { useCallback, useEffect, useRef, useState } from "react";
import "./Chat.scss";
import ChatHeader from "./ChatHeader";
import ChatMessage from "./ChatMessage";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import CardGiftcardIcon from "@mui/icons-material/CardGiftcard";
import GifIcon from "@mui/icons-material/Gif";
import EmojiEmotionsIcon from "@mui/icons-material/EmojiEmotions";
import { useAppSelector } from "../../app/hooks";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "../../firebase";
import useSubCollection from "../../hooks/useSubCollection";

/** スクロール位置が末尾から何px以内なら「末尾にいる」とみなす閾値 */
const SCROLL_THRESHOLD = 100;

const Chat = () => {
    const [inputText, setInputText] = useState("");
    const [sendError, setSendError] = useState<string | null>(null);
    const messageEndRef = useRef<HTMLDivElement>(null);
    const chatMessageRef = useRef<HTMLDivElement>(null);
    const isNearBottomRef = useRef(true);

    const channelId = useAppSelector((state) => state.channel.channelId);
    const channelName = useAppSelector((state) => state.channel.channelName);
    const user = useAppSelector((state) => state.user.user);
    const { subDocuments: messages, loading, error } = useSubCollection("channels", "messages");
    const canSend = Boolean(channelId && user && inputText.trim());

    const handleScroll = useCallback(() => {
        const el = chatMessageRef.current;
        if (!el) return;
        isNearBottomRef.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < SCROLL_THRESHOLD;
    }, []);

    // ユーザーが末尾付近にいるときだけ自動スクロール
    useEffect(() => {
        if (isNearBottomRef.current) {
            messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages]);

    // チャンネル切替時に送信エラーをクリア
    useEffect(() => {
        setSendError(null);
    }, [channelId]);

    const sendMessage = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setSendError(null);
        const trimmedMessage = inputText.trim();

        if (!channelId || !user || !trimmedMessage) {
            return;
        }

        try {
            await addDoc(collection(db, "channels", channelId, "messages"), {
                message: trimmedMessage,
                timestamp: serverTimestamp(),
                user,
            });
            setInputText("");
        } catch (err) {
            console.error("メッセージ送信に失敗:", err);
            setSendError("送信に失敗しました。もう一度お試しください。");
        }
    };

    return (
        <div className="chat">
            <ChatHeader channelName={channelName} />

            <div className="chatMessage" ref={chatMessageRef} onScroll={handleScroll}>
                {!channelId && (
                    <div className="chatEmpty">
                        <p>チャンネルを選択してください</p>
                    </div>
                )}

                {channelId && loading && (
                    <div className="chatLoading">
                        <p>メッセージを読み込み中…</p>
                    </div>
                )}

                {channelId && error && (
                    <div className="chatError">
                        <p>{error}</p>
                    </div>
                )}

                {channelId && !loading && !error && messages.length === 0 && (
                    <div className="chatEmpty">
                        <p>まだメッセージがありません。最初のメッセージを送信しましょう！</p>
                    </div>
                )}

                {messages.map((msg) => (
                    <ChatMessage key={msg.id} message={msg} />
                ))}
                <div ref={messageEndRef} />
            </div>

            <div className="chatInput">
                <AddCircleOutlineIcon />
                <form onSubmit={sendMessage}>
                    <input
                        type="text"
                        placeholder={channelId ? "メッセージを送信" : "チャンネルを選択してください"}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setInputText(e.target.value)}
                        value={inputText}
                        disabled={!channelId}
                    />
                    <button type="submit" className="chatInputButton" disabled={!canSend}>
                        送信
                    </button>
                </form>
                <div className="chatInputIcons">
                    <CardGiftcardIcon />
                    <GifIcon />
                    <EmojiEmotionsIcon />
                </div>
            </div>
            {sendError && (
                <div className="chatSendError">
                    <p>{sendError}</p>
                </div>
            )}
        </div>
    );
};

export default Chat;
