import { useCallback, useEffect, useRef, useState } from "react";
import "./Chat.scss";
import ChatHeader from "./ChatHeader";
import ChatMessage from "./ChatMessage";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import { useAppSelector, useAppDispatch } from "../../app/hooks";
import { addDoc, collection, serverTimestamp, doc, updateDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "../../firebase";
import useSubCollection from "../../hooks/useSubCollection";
import useMessageSearch from "../../hooks/useMessageSearch";
import useDraft from "../../hooks/useDraft";
import { addToast } from "../../features/uiSlice";

const SCROLL_THRESHOLD = 100;
const MAX_RETRIES = 2;
const TEXT_FILE_THRESHOLD = 2000;
const PREVIEW_LENGTH = 200;

const Chat = () => {
    const [sendError, setSendError] = useState<string | null>(null);
    const [retryPayload, setRetryPayload] = useState<{ text: string } | null>(null);
    const messageEndRef = useRef<HTMLDivElement>(null);
    const chatMessageRef = useRef<HTMLDivElement>(null);
    const isNearBottomRef = useRef(true);
    const dispatch = useAppDispatch();

    const channelId = useAppSelector((state) => state.channel.channelId);
    const channelName = useAppSelector((state) => state.channel.channelName);
    const user = useAppSelector((state) => state.user.user);
    const { subDocuments: messages, loading, error } = useSubCollection("channels", "messages");
    const { query: searchQuery, setQuery: setSearchQuery, filteredMessages, isFiltering } = useMessageSearch(messages);
    const [inputText, setInputText] = useDraft(channelId);

    const displayMessages = searchQuery.trim() ? filteredMessages : messages;
    const canSend = Boolean(channelId && user && inputText.trim());

    const handleScroll = useCallback(() => {
        const el = chatMessageRef.current;
        if (!el) return;
        isNearBottomRef.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < SCROLL_THRESHOLD;
    }, []);

    useEffect(() => {
        if (isNearBottomRef.current) {
            const prefersReducedMotion = window.matchMedia(
                "(prefers-reduced-motion: reduce)"
            ).matches;
            messageEndRef.current?.scrollIntoView({
                behavior: prefersReducedMotion ? "auto" : "smooth",
            });
        }
    }, [messages]);

    useEffect(() => {
        setSendError(null);
        setRetryPayload(null);
    }, [channelId]);

    const uploadTextFile = async (text: string, channelId: string, uid: string): Promise<string> => {
        const timestamp = Date.now();
        const filePath = `text-messages/${channelId}/${timestamp}_${uid}.txt`;
        const fileRef = ref(storage, filePath);
        const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
        await uploadBytes(fileRef, blob);
        return getDownloadURL(fileRef);
    };

    const doSend = async (text: string, retriesLeft = MAX_RETRIES) => {
        if (!channelId || !user) return;

        const author = {
            uid: user.uid,
            displayName: user.displayName ?? "不明なユーザー",
            photoUrl: user.photo,
        };

        try {
            const isLongMessage = text.length > TEXT_FILE_THRESHOLD;
            let textFileUrl: string | undefined;
            let displayText = text;

            if (isLongMessage) {
                textFileUrl = await uploadTextFile(text, channelId, user.uid);
                displayText = text.slice(0, PREVIEW_LENGTH) + "...";
            }

            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const messageData: Record<string, any> = {
                text: displayText,
                author,
                mentioned: [],
                edited: false,
                deleted: false,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            };

            if (textFileUrl) {
                messageData.textFileUrl = textFileUrl;
            }

            await addDoc(collection(db, "channels", channelId, "messages"), messageData);
            setInputText("");
            setSendError(null);
            setRetryPayload(null);
        } catch (err) {
            console.error("メッセージ送信に失敗:", err);
            if (retriesLeft > 0) {
                setSendError(`送信に失敗しました。リトライ中… (残り${retriesLeft}回)`);
                await new Promise((r) => setTimeout(r, 1000));
                return doSend(text, retriesLeft - 1);
            }
            setSendError("送信に失敗しました。「再送信」ボタンで再試行できます。");
            setRetryPayload({ text });
            dispatch(addToast({ kind: "error", message: "メッセージの送信に失敗しました" }));
        }
    };

    const sendMessage = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setSendError(null);
        const trimmedMessage = inputText.trim();

        if (!channelId || !user || !trimmedMessage) return;

        await doSend(trimmedMessage);
    };

    const handleRetry = () => {
        if (retryPayload) {
            doSend(retryPayload.text);
        }
    };

    const handleEditMessage = async (messageId: string, newText: string) => {
        if (!channelId) return;
        try {
            const msgRef = doc(db, "channels", channelId, "messages", messageId);
            await updateDoc(msgRef, {
                text: newText,
                edited: true,
                updatedAt: serverTimestamp(),
            });
        } catch {
            dispatch(addToast({ kind: "error", message: "メッセージの編集に失敗しました" }));
        }
    };

    const handleDeleteMessage = async (messageId: string) => {
        if (!channelId) return;
        try {
            const msgRef = doc(db, "channels", channelId, "messages", messageId);
            await updateDoc(msgRef, {
                deleted: true,
                updatedAt: serverTimestamp(),
            });
        } catch {
            dispatch(addToast({ kind: "error", message: "メッセージの削除に失敗しました" }));
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            const form = e.currentTarget.form;
            if (form && canSend) {
                form.requestSubmit();
            }
        }
    };

    return (
        <main className="chat">
            <ChatHeader
                channelName={channelName}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
            />

            <div
                className="chatMessage"
                ref={chatMessageRef}
                onScroll={handleScroll}
                role="log"
                aria-live="polite"
                aria-relevant="additions"
                aria-label="メッセージ一覧"
            >
                {!channelId && (
                    <div className="chatEmpty">
                        <p>チャンネルを選択してください</p>
                    </div>
                )}

                {channelId && loading && (
                    <div className="chatLoading" aria-live="polite">
                        <p>メッセージを読み込み中…</p>
                    </div>
                )}

                {channelId && error && (
                    <div className="chatError" role="alert">
                        <p>{error}</p>
                    </div>
                )}

                {channelId && !loading && !error && displayMessages.length === 0 && (
                    <div className="chatEmpty">
                        <p>
                            {searchQuery.trim()
                                ? "検索結果が見つかりませんでした"
                                : "まだメッセージがありません。最初のメッセージを送信しましょう！"}
                        </p>
                    </div>
                )}

                {isFiltering && (
                    <div className="chatLoading" aria-live="polite">
                        <p>検索中…</p>
                    </div>
                )}

                {displayMessages.map((msg) => (
                    <ChatMessage
                        key={msg.id}
                        message={msg}
                        isOwn={msg.author.uid === user?.uid}
                        onEdit={handleEditMessage}
                        onDelete={handleDeleteMessage}
                    />
                ))}
                <div ref={messageEndRef} />
            </div>

            <div className="chatInput">
                <button
                    className="chatInputIcon"
                    aria-label="添付ファイルを追加"
                    type="button"
                >
                    <AddCircleOutlineIcon />
                </button>
                <form onSubmit={sendMessage} aria-label="メッセージ送信">
                    <label htmlFor="message-input" className="srOnly">
                        メッセージを入力
                    </label>
                    <input
                        id="message-input"
                        type="text"
                        placeholder={
                            channelId
                                ? `#${channelName ?? "チャンネル"} にメッセージを送信`
                                : "チャンネルを選択してください"
                        }
                        onChange={(e) => setInputText(e.target.value)}
                        onKeyDown={handleKeyDown}
                        value={inputText}
                        disabled={!channelId}
                        autoComplete="off"
                    />
                    <button
                        type="submit"
                        className="chatInputButton"
                        disabled={!canSend}
                        aria-label="送信"
                    >
                        送信
                    </button>
                </form>
            </div>
            {sendError && (
                <div className="chatSendError" role="alert">
                    <p>{sendError}</p>
                    {retryPayload && (
                        <button
                            type="button"
                            className="chatRetryButton"
                            onClick={handleRetry}
                        >
                            再送信
                        </button>
                    )}
                </div>
            )}
        </main>
    );
};

export default Chat;
