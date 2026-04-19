import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./Chat.scss";
import ChatAttachmentPreview from "./ChatAttachmentPreview";
import ChatHeader from "./ChatHeader";
import ChatMessage from "./ChatMessage";
import MentionAutocomplete from "./MentionAutocomplete";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { useAppSelector, useAppDispatch } from "../../app/hooks";
import {
    collection,
    doc,
    getDoc,
    serverTimestamp,
    updateDoc,
    setDoc,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "../../firebase";
import useSubCollection from "../../hooks/useSubCollection";
import useMessageSearch from "../../hooks/useMessageSearch";
import useDraft from "../../hooks/useDraft";
import useFileUpload from "../../hooks/useFileUpload";
import useUsers from "../../hooks/useUsers";
import useChannels from "../../hooks/useChannels";
import useTypingIndicator from "../../hooks/useTypingIndicator";
import TypingIndicator from "./TypingIndicator";
import useMarkAsRead from "../../hooks/useMarkAsRead";
import useMentionAutocomplete from "../../hooks/useMentionAutocomplete";
import useChatScroll from "../../hooks/useChatScroll";
import useMessageActions from "../../hooks/useMessageActions";
import useChannelMeta from "../../hooks/useChannelMeta";
import useFileAttachments from "../../hooks/useFileAttachments";
import usePinnedMessages from "../../hooks/usePinnedMessages";
import { addToast } from "../../features/uiSlice";
import type { MessageDocument } from "../../Types";
import {
    humanizeFirebaseError,
    isNonRetryableFirebaseError,
    reportError,
} from "../../utils/reportError";

type Props = {
    isMobileViewport?: boolean;
    mobileView?: "channelList" | "chat";
    onMobileBack?: () => void;
};

const MAX_RETRIES = 2;
const TEXT_FILE_THRESHOLD = 2000;
const PREVIEW_LENGTH = 200;

type MessageAttachment = {
    name: string;
    url: string;
    type: string;
    size: number;
    spoiler?: boolean;
};

const buildReplyPreview = (message: MessageDocument) => ({
    id: message.id,
    text: message.deleted ? "" : message.text,
    authorDisplayName: message.author.displayName,
    deleted: message.deleted,
});

const Chat = ({
    isMobileViewport = false,
    mobileView = "chat",
    onMobileBack,
}: Props) => {
    const [sendError, setSendError] = useState<string | null>(null);
    const [retryPayload, setRetryPayload] = useState<{
        text: string;
        replyTo?: MessageDocument["replyTo"];
        attachments: MessageAttachment[];
        mentionedUids: string[];
    } | null>(null);
    const [showPinnedMessages, setShowPinnedMessages] = useState(false);
    const [showMemberList, setShowMemberList] = useState(false);
    const [spoilerMode, setSpoilerMode] = useState(false);
    const [replyTarget, setReplyTarget] = useState<MessageDocument | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const dispatch = useAppDispatch();

    const channelId = useAppSelector((state) => state.channel.channelId);
    const user = useAppSelector((state) => state.user.user);
    const { documents: channels } = useChannels();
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
    const { uploadFiles, uploading, progress, error: uploadError, validateFiles } = useFileUpload();
    const { users } = useUsers();
    const { typingUsers, sendTyping, clearTyping } = useTypingIndicator(channelId);
    const markAsRead = useMarkAsRead();

    const mention = useMentionAutocomplete({
        textareaRef,
        inputText,
        setInputText,
        users,
    });

    const { chatMessageRef, messageEndRef, sentinelRef, handleScroll } =
        useChatScroll({ messages, loadMore, loadingMore, hasMore, loading });

    const { memberMap, channelIsPublic } = useChannelMeta(channelId);
    const { pinnedMessages, loading: pinnedMessagesLoading } = usePinnedMessages();

    const {
        pendingFiles,
        clearPendingFiles,
        dragOver,
        removePendingFile,
        onFileInputChange: handleFileInputChange,
        onDragOver: handleDragOver,
        onDragLeave: handleDragLeave,
        onDrop: handleDrop,
    } = useFileAttachments({ channelId, uploading, validateFiles });

    const displayMessages = (searchQuery.trim() ? filteredMessages : messages).filter(
        (message) => !message.deleted
    );
    const currentChannelDocument = useMemo(
        () => channels.find((channel) => channel.id === channelId) ?? null,
        [channelId, channels]
    );
    const channelName = useMemo(() => {
        if (!currentChannelDocument) return null;
        if (!currentChannelDocument.isDM) {
            return currentChannelDocument.channelName;
        }
        const peerId =
            Object.keys(currentChannelDocument.members).find(
                (memberId) => memberId !== user?.uid
            ) ?? null;
        if (!peerId) return currentChannelDocument.channelName;
        const peer = users.find((candidate) => candidate.uid === peerId);
        return peer?.displayName ?? currentChannelDocument.channelName;
    }, [currentChannelDocument, user?.uid, users]);
    const isDirectMessage = currentChannelDocument?.isDM === true;
    const canSend = Boolean(channelId && user && (inputText.trim() || pendingFiles.length > 0));

    const sendAbortRef = useRef<AbortController | null>(null);

    useEffect(() => {
        setSendError(null);
        setRetryPayload(null);
        mention.consumeMentionedUids("");
        mention.closeMention();
        setShowMemberList(false);
        setReplyTarget(null);
        sendAbortRef.current?.abort();
        sendAbortRef.current = null;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [channelId]);

    useEffect(() => {
        return () => {
            sendAbortRef.current?.abort();
            sendAbortRef.current = null;
        };
    }, []);

    useEffect(() => {
        if (!isMobileViewport || mobileView === "chat") return;

        setShowPinnedMessages(false);
        setShowMemberList(false);
    }, [isMobileViewport, mobileView]);

    const latestMessage = useMemo(
        () => messages[messages.length - 1] ?? null,
        [messages]
    );
    useEffect(() => {
        if (!channelId) return;
        markAsRead({
            id: channelId,
            lastMessageAt: latestMessage?.createdAt ?? null,
        });
    }, [channelId, latestMessage?.id, latestMessage?.createdAt, markAsRead]);

    const uploadTextFile = async (text: string, channelId: string, uid: string): Promise<string> => {
        const timestamp = Date.now();
        const filePath = `text-messages/${channelId}/${timestamp}_${uid}_message.txt`;
        const fileRef = ref(storage, filePath);
        const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
        await uploadBytes(fileRef, blob);
        return getDownloadURL(fileRef);
    };

    const buildMessageTextData = useCallback(
        async (text: string): Promise<{ text: string; textFileUrl?: string }> => {
            if (!channelId || !user) {
                throw new Error("message text cannot be built without channel and user");
            }

            const normalizedText = text.trim();
            if (normalizedText.length > TEXT_FILE_THRESHOLD) {
                return {
                    text: normalizedText.slice(0, PREVIEW_LENGTH) + "...",
                    textFileUrl: await uploadTextFile(normalizedText, channelId, user.uid),
                };
            }

            return { text: normalizedText };
        },
        [channelId, user]
    );

    const doSend = async (
        text: string,
        replyTo: MessageDocument["replyTo"],
        retriesLeft = MAX_RETRIES,
        attachments: MessageAttachment[] = [],
        mentionedUids: string[] = [],
        signal?: AbortSignal
    ) => {
        if (!channelId || !user) return;
        if (signal?.aborted) return;

        const author = {
            uid: user.uid,
            displayName: user.displayName ?? "不明なユーザー",
            photoUrl: user.photoUrl,
        };

        try {
            const { text: displayText, textFileUrl } = await buildMessageTextData(text);
            if (signal?.aborted) return;
            const channelRef = doc(db, "channels", channelId);
            const messageRef = doc(collection(db, "channels", channelId, "messages"));
            const channelSnapshot = await getDoc(channelRef);
            if (signal?.aborted) return;
            const channelData = channelSnapshot.data() as
                | {
                      isPublic?: boolean;
                      members?: Record<string, boolean>;
                  }
                | undefined;
            const shouldJoinPublicChannel =
                channelData?.isPublic === true && channelData.members?.[user.uid] !== true;

            const messageData: Record<string, unknown> = {
                text: displayText,
                author,
                ...(replyTo ? { replyTo } : {}),
                mentioned: mentionedUids,
                edited: false,
                deleted: false,
                pinned: false,
                pinnedAt: null,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            };

            if (textFileUrl) {
                messageData.textFileUrl = textFileUrl;
            }
            if (attachments.length > 0) {
                messageData.attachments = attachments;
            }

            // メンバー追加を先に確定させないと、メッセージ作成の
            // セキュリティルール (isChannelMember) が通らない
            if (shouldJoinPublicChannel) {
                await setDoc(
                    channelRef,
                    {
                        members: {
                            [user.uid]: true,
                        },
                    },
                    { merge: true }
                );
                if (signal?.aborted) return;
            }

            await setDoc(messageRef, messageData);
            if (signal?.aborted) return;
            clearTyping();
            try {
                await updateDoc(channelRef, {
                    lastMessageAt: serverTimestamp(),
                });
            } catch (channelUpdateError) {
                reportError(channelUpdateError, "Chat.updateLastMessageAt", {
                    channelId,
                    messageId: messageRef.id,
                });
            }
            setInputText("");
            setSendError(null);
            setRetryPayload(null);
            setReplyTarget(null);
        } catch (err) {
            if (signal?.aborted) return;
            reportError(err, "Chat.doSend", {
                channelId,
                retriesLeft,
                hasAttachments: attachments.length > 0,
                mentionCount: mentionedUids.length,
            });
            const nonRetryable = isNonRetryableFirebaseError(err);
            if (retriesLeft > 0 && !nonRetryable) {
                setSendError(`送信に失敗しました。リトライ中… (残り${retriesLeft}回)`);
                await new Promise((r) => setTimeout(r, 1000));
                if (signal?.aborted) return;
                return doSend(text, replyTo, retriesLeft - 1, attachments, mentionedUids, signal);
            }
            const message = humanizeFirebaseError(err);
            setSendError(nonRetryable ? message : "送信に失敗しました。「再送信」ボタンで再試行できます。");
            setRetryPayload(
                nonRetryable
                    ? null
                    : { text, replyTo, attachments, mentionedUids }
            );
            dispatch(addToast({ kind: "error", message }));
        }
    };

    const sendMessage = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setSendError(null);
        const trimmedMessage = inputText.trim();

        if (!channelId || !user) return;
        if (!trimmedMessage && pendingFiles.length === 0) return;

        // Upload files first if any
        let attachments: MessageAttachment[] = [];
        if (pendingFiles.length > 0) {
            try {
                attachments = await uploadFiles(channelId, pendingFiles);
                if (spoilerMode) {
                    attachments = attachments.map(a => ({ ...a, spoiler: true }));
                }
                clearPendingFiles();
                setSpoilerMode(false);
            } catch (err) {
                reportError(err, "Chat.uploadFiles", {
                    channelId,
                    fileCount: pendingFiles.length,
                });
                dispatch(
                    addToast({
                        kind: "error",
                        message: humanizeFirebaseError(err),
                    })
                );
                return;
            }
        }

        const uids = mention.consumeMentionedUids(trimmedMessage);
        mention.closeMention();
        sendAbortRef.current?.abort();
        const controller = new AbortController();
        sendAbortRef.current = controller;
        await doSend(
            trimmedMessage || "",
            replyTarget ? buildReplyPreview(replyTarget) : undefined,
            MAX_RETRIES,
            attachments,
            uids,
            controller.signal
        );
    };

    const handleRetry = async () => {
        if (!retryPayload) return;
        sendAbortRef.current?.abort();
        const controller = new AbortController();
        sendAbortRef.current = controller;
        await doSend(
            retryPayload.text,
            retryPayload.replyTo,
            MAX_RETRIES,
            retryPayload.attachments,
            retryPayload.mentionedUids,
            controller.signal
        );
    };

    const findMessage = useCallback(
        (id: string) => messages.find((m) => m.id === id),
        [messages],
    );
    const {
        editMessage: handleEditMessage,
        deleteMessage: handleDeleteMessage,
        pinMessage: handlePinMessage,
    } = useMessageActions({ channelId, buildMessageTextData, findMessage });

    const scrollToMessage = useCallback((messageId: string) => {
        const container = chatMessageRef.current;
        if (!container) return;
        const target = container.querySelector(`[data-message-id="${messageId}"]`);
        if (target) {
            target.scrollIntoView({ behavior: "smooth", block: "center" });
            target.classList.add("message--highlight");
            setTimeout(() => target.classList.remove("message--highlight"), 2000);
        }
    }, []);

    const adjustTextareaHeight = useCallback(() => {
        const textarea = textareaRef.current;
        if (!textarea) return;
        textarea.style.height = "auto";
        textarea.style.height = `${textarea.scrollHeight}px`;
    }, []);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        // IME 変換中の Enter を誤送信させない (主に日本語入力)
        const isComposing =
            e.nativeEvent.isComposing || e.keyCode === 229;

        if (mention.handleKeyDown(e, isComposing)) return;

        if (e.key === "Enter" && !e.shiftKey && !isComposing) {
            e.preventDefault();
            const form = e.currentTarget.form;
            if (form && canSend) {
                form.requestSubmit();
            }
        }
    };

    useEffect(() => {
        adjustTextareaHeight();
    }, [inputText, adjustTextareaHeight]);

    return (
        <main
            className={`chat${dragOver ? " chat--dragover" : ""}${
                isMobileViewport && mobileView !== "chat" ? " chat--mobile-hidden" : ""
            }`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            aria-hidden={isMobileViewport && mobileView !== "chat" ? true : undefined}
        >
            <ChatHeader
                channelName={channelName}
                isDirectMessage={isDirectMessage}
                channelId={channelId}
                memberMap={memberMap}
                channelIsPublic={channelIsPublic}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                pinnedMessages={pinnedMessages}
                pinnedMessagesLoading={pinnedMessagesLoading}
                showPinnedMessages={showPinnedMessages}
                onTogglePinnedMessages={() => setShowPinnedMessages((prev) => !prev)}
                onUnpinMessage={(messageId) => handlePinMessage(messageId, false)}
                onNavigateToMessage={scrollToMessage}
                showMemberList={showMemberList}
                onToggleMemberList={() => setShowMemberList((prev) => !prev)}
                showBackButton={isMobileViewport}
                onBack={onMobileBack}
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
                                key={`${channelId ?? "no-channel"}:${msg.id}`}
                                message={msg}
                                isOwn={msg.author.uid === user?.uid}
                                onEdit={handleEditMessage}
                                onDelete={handleDeleteMessage}
                                onPin={handlePinMessage}
                                onReply={setReplyTarget}
                            />
                        ))}
                    </>
                )}
                <div ref={messageEndRef} />
            </div>

            {dragOver && (
                <div className="chatDropOverlay">
                    <p>ここにファイルをドロップ</p>
                </div>
            )}

            <ChatAttachmentPreview
                pendingFiles={pendingFiles}
                uploading={uploading}
                progress={progress}
                uploadError={uploadError}
                onRemove={removePendingFile}
            />

            <TypingIndicator typingUsers={typingUsers} />

            <div className="chatInput">
                <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/gif,image/webp,application/pdf,text/plain"
                    onChange={handleFileInputChange}
                    className="u-hidden"
                />
                <button
                    className="chatInputIcon"
                    aria-label="添付ファイルを追加"
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={!channelId || uploading}
                >
                    <AddCircleOutlineIcon />
                </button>
                {pendingFiles.length > 0 && (
                    <button
                        className={`chatInputIcon chatSpoilerToggle${spoilerMode ? " chatSpoilerToggle--active" : ""}`}
                        aria-label={spoilerMode ? "ネタバレモードを解除" : "ネタバレモードを有効にする"}
                        aria-pressed={spoilerMode}
                        type="button"
                        onClick={() => setSpoilerMode((prev) => !prev)}
                    >
                        <VisibilityOffIcon />
                    </button>
                )}
                <form onSubmit={sendMessage} aria-label="メッセージ送信" className="u-relative">
                    <MentionAutocomplete
                        users={users}
                        queryText={mention.mentionQuery}
                        visible={mention.mentionVisible}
                        selectedIndex={mention.mentionIndex}
                        onSelect={mention.selectMention}
                    />
                    {replyTarget && (
                        <div className="chatReplyPreview" aria-live="polite">
                            <div className="chatReplyPreviewBody">
                                <span className="chatReplyPreviewLabel">
                                    {replyTarget.author.displayName} に返信
                                </span>
                                <p>
                                    {replyTarget.deleted
                                        ? "このメッセージは削除されました"
                                        : replyTarget.text}
                                </p>
                            </div>
                            <button
                                type="button"
                                className="chatReplyPreviewCancel"
                                onClick={() => setReplyTarget(null)}
                                aria-label="返信を取り消す"
                            >
                                キャンセル
                            </button>
                        </div>
                    )}
                    <label htmlFor="message-input" className="srOnly">
                        メッセージを入力
                    </label>
                    <div className="chatInputRow">
                        <textarea
                            id="message-input"
                            ref={textareaRef}
                            placeholder={
                                channelId
                                    ? `${isDirectMessage ? "@" : "#"}${channelName ?? "チャンネル"} にメッセージを送信`
                                    : "チャンネルを選択してください"
                            }
                            onChange={(e) => {
                                setInputText(e.target.value);
                                mention.detectMention(e.target);
                                sendTyping();
                            }}
                            onKeyDown={handleKeyDown}
                            value={inputText}
                            disabled={!channelId || uploading}
                            autoComplete="off"
                            rows={1}
                        />
                        <button
                            type="submit"
                            className="chatInputButton"
                            disabled={!canSend || uploading}
                            aria-label="送信"
                        >
                            <SendRoundedIcon fontSize="small" />
                        </button>
                    </div>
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
