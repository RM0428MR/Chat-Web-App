import { useCallback, useEffect, useRef, useState } from "react";
import "./Chat.scss";
import ChatHeader from "./ChatHeader";
import ChatMessage from "./ChatMessage";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import { useAppSelector, useAppDispatch } from "../../app/hooks";
import { addDoc, collection, serverTimestamp, doc, updateDoc } from "firebase/firestore";
import { db } from "../../firebase";
import useSubCollection from "../../hooks/useSubCollection";
import useMessageSearch from "../../hooks/useMessageSearch";
import useDraft from "../../hooks/useDraft";
import { addToast } from "../../features/uiSlice";

const SCROLL_THRESHOLD = 100;
const MAX_RETRIES = 2;

const Chat = () => {
    const [sendError, setSendError] = useState<string | null>(null);
    const [retryPayload, setRetryPayload] = useState<{ text: string } | null>(null);
    const messageEndRef = useRef<HTMLDivElement>(null);
    const chatMessageRef = useRef<HTMLDivElement>(null);
    const sentinelRef = useRef<HTMLDivElement>(null);
    const isNearBottomRef = useRef(true);
    const prevScrollHeightRef = useRef<number>(0);
    const dispatch = useAppDispatch();

    const channelId = useAppSelector((state) => state.channel.channelId);
    const channelName = useAppSelector((state) => state.channel.channelName);
    const user = useAppSelector((state) => state.user.user);
    const {
        subDocuments: messages,
        loading,
        error,
        loadMore,
        hasMore,
        loadingMore,
    } = useSubCollection("channels", "messages");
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

    // Auto-scroll to bottom for new messages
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

    // スクロール位置維持: loadingMore が true になったとき現在の scrollHeight を記録
    useEffect(() => {
        if (loadingMore && chatMessageRef.current) {
            prevScrollHeightRef.current = chatMessageRef.current.scrollHeight;
        }
    }, [loadingMore]);

    // 古いメッセージ追加後にスクロール位置を補正
    const prevMessageCountRef = useRef(0);
    useEffect(() => {
        const el = chatMessageRef.current;
        if (!el) return;

        // 古いメッセージが追加された場合（メッセージ数が増え、かつ前の scrollHeight が記録されている）
        if (
            prevScrollHeightRef.current > 0 &&
            messages.length > prevMessageCountRef.current
        ) {
            const diff = el.scrollHeight - prevScrollHeightRef.current;
            if (diff > 0) {
                el.scrollTop += diff;
            }
            prevScrollHeightRef.current = 0;
        }
        prevMessageCountRef.current = messages.length;
    }, [messages]);

    // IntersectionObserver for infinite scroll
    useEffect(() => {
        const sentinel = sentinelRef.current;
        const container = chatMessageRef.current;
        if (!sentinel || !container) return;

        const observer = new IntersectionObserver(
            (entries) => {
                const entry = entries[0];
                if (entry.isIntersecting && hasMore && !loadingMore && !loading) {
                    loadMore();
                }
            },
            {
                root: container,
                rootMargin: "200px 0px 0px 0px",
                threshold: 0,
            }
        );

        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [hasMore, loadingMore, loading, loadMore]);

    const doSend = async (text: string, retriesLeft = MAX_RETRIES) => {
        if (!channelId || !user) return;

        const author = {
            uid: user.uid,
            displayName: user.displayName ?? "不明なユーザー",
            photoUrl: user.photo,
        };

        try {
            await addDoc(collection(db, "channels", channelId, "messages"), {
                text,
                author,
                mentioned: [],
                edited: false,
                deleted: false,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            });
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

        if (trimmedMessage.length > 2000) {
            setSendError("メッセージは2000文字以内にしてください。");
            return;
        }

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

                {channelId && !loading && !error && (
                    <>
                        {/* Sentinel element for infinite scroll */}
                        <div ref={sentinelRef} className="chatScrollSentinel" />

                        {/* Loading spinner for older messages */}
                        {loadingMore && (
                            <div className="chatLoadingMore" aria-live="polite">
                                <div className="chatSpinner" />
                                <p>過去のメッセージを読み込み中…</p>
                            </div>
                        )}

                        {/* No more messages indicator */}
                        {!hasMore && displayMessages.length > 0 && (
                            <div className="chatNoMore">
                                <p>これ以上メッセージはありません</p>
                            </div>
                        )}

                        {displayMessages.length === 0 && (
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
                    </>
                )}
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
                        maxLength={2000}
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
