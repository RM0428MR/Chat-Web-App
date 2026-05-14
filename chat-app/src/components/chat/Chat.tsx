import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import "./Chat.scss";
import { ChatAttachmentPreview } from "./ChatAttachmentPreview";
import { ChatHeader } from "./ChatHeader";
import { ChatMessage } from "./ChatMessage";
import { MentionAutocomplete } from "./MentionAutocomplete";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutlined";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { useAppSelector, useAppDispatch } from "../../app/hooks";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "../../firebase";
import { useSubCollection } from "../../hooks/useSubCollection";
import { useMessageSearch } from "../../hooks/useMessageSearch";
import { useDraft } from "../../hooks/useDraft";
import { useFileUpload } from "../../hooks/useFileUpload";
import { useUsers } from "../../hooks/useUsers";
import { useChannels } from "../../hooks/useChannels";
import { useChannelMembers } from "../../hooks/useChannelMembers";
import { useTypingIndicator } from "../../hooks/useTypingIndicator";
import { TypingIndicator } from "./TypingIndicator";
import { useMarkAsRead } from "../../hooks/useMarkAsRead";
import { useMentionAutocomplete } from "../../hooks/useMentionAutocomplete";
import { useChatScroll } from "../../hooks/useChatScroll";
import { useMessageActions } from "../../hooks/useMessageActions";
import { useChannelMeta } from "../../hooks/useChannelMeta";
import { useFileAttachments } from "../../hooks/useFileAttachments";
import { usePinnedMessages } from "../../hooks/usePinnedMessages";
import { useSendMessage } from "../../hooks/useSendMessage";
import { useToggleReaction } from "../../hooks/useToggleReaction";
import { addToast } from "../../features/uiSlice";
import type { Attachment, MessageDocument } from "../../Types";
import { humanizeFirebaseError, reportError } from "../../utils/reportError";
import { FIRESTORE_PATHS } from "../../constants/firestorePaths";
import { ACCEPT_ATTACHMENT_MIME } from "../../constants/upload";
import { storagePaths } from "../../constants/storagePaths";

type ChatProps = {
    isMobileViewport?: boolean;
    mobileView?: "channelList" | "chat";
    onMobileBack?: () => void;
};

const TEXT_FILE_THRESHOLD = 2000;
const PREVIEW_LENGTH = 200;
const MESSAGE_HIGHLIGHT_DURATION_MS = 2000;

const buildReplyPreview = (message: MessageDocument) => ({
    id: message.id,
    text: message.deleted ? "" : message.text,
    authorDisplayName: message.author.displayName,
    deleted: message.deleted,
});

export const Chat = ({
    isMobileViewport = false,
    mobileView = "chat",
    onMobileBack,
}: ChatProps) => {
    const [showPinnedMessages, setShowPinnedMessages] = useState(false);
    const [showMemberList, setShowMemberList] = useState(false);
    const [spoilerMode, setSpoilerMode] = useState(false);
    const [replyTarget, setReplyTarget] = useState<MessageDocument | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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
    } = useSubCollection(FIRESTORE_PATHS.CHANNELS, FIRESTORE_PATHS.MESSAGES);
    const { query: searchQuery, setQuery: setSearchQuery, filteredMessages, isFiltering } = useMessageSearch(messages);
    const [inputText, setInputText] = useDraft(channelId);
    const { uploadFiles, uploading, progress, error: uploadError, validateFiles } = useFileUpload();
    const { users, loading: usersLoading } = useUsers();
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
    const {
        members,
        loading: membersLoading,
        error: membersError,
    } = useChannelMembers(channelId, memberMap);
    const { pinnedMessages, loading: pinnedMessagesLoading } = usePinnedMessages();
    const toggleReaction = useToggleReaction(channelId);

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

    const displayMessages = useMemo(
        () =>
            (searchQuery.trim() ? filteredMessages : messages).filter(
                (message) => !message.deleted,
            ),
        [searchQuery, filteredMessages, messages],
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

    const { consumeMentionedUids, closeMention } = mention;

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

    const uploadTextFile = useCallback(
        async (text: string, targetChannelId: string, uid: string): Promise<string> => {
            const timestamp = Date.now();
            const filePath = storagePaths.textMessage(
                targetChannelId,
                `${timestamp}_${uid}_message.txt`,
            );
            const fileRef = ref(storage, filePath);
            const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
            await uploadBytes(fileRef, blob);
            return getDownloadURL(fileRef);
        },
        [],
    );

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
        [channelId, user, uploadTextFile],
    );

    const handleSendSuccess = useCallback(() => {
        // React 19 では form submit 配下の async callback からの setState が
        // transition 扱いになり、controlled textarea の反映が遅延するケースがある。
        // textarea を確実に空文字へ同期反映するため flushSync で強制する。
        flushSync(() => {
            setInputText("");
        });
        setReplyTarget(null);
    }, [setInputText]);

    const {
        send,
        retry: handleRetry,
        sendError,
        retryPayload,
        clearState: clearSendState,
    } = useSendMessage({
        channelId,
        user,
        buildMessageTextData,
        onSuccess: handleSendSuccess,
        onTypingClear: clearTyping,
    });

    useEffect(() => {
        clearSendState();
        consumeMentionedUids("");
        closeMention();
        setShowMemberList(false);
        setReplyTarget(null);
    }, [channelId, clearSendState, consumeMentionedUids, closeMention]);

    const sendMessage = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const trimmedMessage = inputText.trim();

        if (!channelId || !user) return;
        if (!trimmedMessage && pendingFiles.length === 0) return;

        let attachments: Attachment[] = [];
        if (pendingFiles.length > 0) {
            try {
                attachments = await uploadFiles(channelId, pendingFiles);
                if (spoilerMode) {
                    attachments = attachments.map((a) => ({ ...a, spoiler: true }));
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
                    }),
                );
                return;
            }
        }

        const uids = consumeMentionedUids(trimmedMessage);
        closeMention();
        await send({
            text: trimmedMessage || "",
            replyTo: replyTarget ? buildReplyPreview(replyTarget) : undefined,
            attachments,
            mentionedUids: uids,
        });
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

    const [pendingScrollMessageId, setPendingScrollMessageId] = useState<
        string | null
    >(null);
    const [highlightedMessageId, setHighlightedMessageId] = useState<
        string | null
    >(null);

    const scrollToMessage = useCallback((messageId: string) => {
        setPendingScrollMessageId(messageId);
    }, []);

    // ピン留めメッセージに飛んだとき、対象が未ロードの古いメッセージなら
    // 見つかるまで loadMore() を繰り返す。見つかったら scrollIntoView & ハイライト。
    // hasMore === false になっても見つからなければ「メッセージが見つかりません」を表示して停止。
    // classList.add() だと React が再 render でクラスを消してしまうため、
    // ハイライト状態は highlightedMessageId ステートで保持し ChatMessage 側で描画する。
    useEffect(() => {
        if (!pendingScrollMessageId) return;
        const container = chatMessageRef.current;
        if (!container) return;

        const target = container.querySelector(
            `[data-message-id="${pendingScrollMessageId}"]`,
        );
        if (target) {
            target.scrollIntoView({ behavior: "smooth", block: "center" });
            setHighlightedMessageId(pendingScrollMessageId);
            if (highlightTimerRef.current) {
                clearTimeout(highlightTimerRef.current);
            }
            highlightTimerRef.current = setTimeout(() => {
                setHighlightedMessageId(null);
                highlightTimerRef.current = null;
            }, MESSAGE_HIGHLIGHT_DURATION_MS);
            setPendingScrollMessageId(null);
            return;
        }

        if (loadingMore) return;
        if (hasMore) {
            loadMore();
            return;
        }

        dispatch(
            addToast({
                kind: "error",
                message: "ピン留めされたメッセージが見つかりませんでした。",
            }),
        );
        setPendingScrollMessageId(null);
    }, [
        pendingScrollMessageId,
        messages,
        hasMore,
        loadingMore,
        loadMore,
        dispatch,
        chatMessageRef,
    ]);

    // チャンネル切り替え時は保留中のジャンプ / ハイライトを取り下げる。
    useEffect(() => {
        setPendingScrollMessageId(null);
        setHighlightedMessageId(null);
    }, [channelId]);

    useEffect(
        () => () => {
            if (highlightTimerRef.current) {
                clearTimeout(highlightTimerRef.current);
                highlightTimerRef.current = null;
            }
        },
        [],
    );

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
                currentUserId={user?.uid ?? ""}
                members={members}
                membersLoading={membersLoading}
                membersError={membersError}
                users={users}
                usersLoading={usersLoading}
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
                                currentUserId={user?.uid ?? ""}
                                isHighlighted={msg.id === highlightedMessageId}
                                onToggleReaction={toggleReaction}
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
                    accept={ACCEPT_ATTACHMENT_MIME}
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
                        suggestions={mention.mentionSuggestions}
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
