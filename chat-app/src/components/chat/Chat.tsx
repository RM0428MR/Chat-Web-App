import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import "./Chat.scss";
import ChatHeader from "./ChatHeader";
import ChatMessage from "./ChatMessage";
import MentionAutocomplete, { MAX_SUGGESTIONS } from "./MentionAutocomplete";
import { buildDeletedMessagePayload, buildEditedMessagePayload, buildPinnedMessagePayload } from "./messagePayload";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import CloseIcon from "@mui/icons-material/Close";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { useAppSelector, useAppDispatch } from "../../app/hooks";
import {
    collection,
    doc,
    getDoc,
    serverTimestamp,
    updateDoc,
    deleteField,
    onSnapshot,
    setDoc,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "../../firebase";
import useSubCollection from "../../hooks/useSubCollection";
import useMessageSearch from "../../hooks/useMessageSearch";
import useDraft from "../../hooks/useDraft";
import useFileUpload, { FileWithPreview } from "../../hooks/useFileUpload";
import useUsers from "../../hooks/useUsers";
import { UserInfo } from "../../hooks/useUsers";
import useTypingIndicator from "../../hooks/useTypingIndicator";
import TypingIndicator from "./TypingIndicator";
import useMarkAsRead from "../../hooks/useMarkAsRead";
import { addToast } from "../../features/uiSlice";
import type { MessageDocument } from "../../Types";

type Props = {
    isMobileViewport?: boolean;
    mobileView?: "channelList" | "chat";
    onMobileBack?: () => void;
};

const SCROLL_THRESHOLD = 100;
const MAX_RETRIES = 2;
const TEXT_FILE_THRESHOLD = 2000;
const PREVIEW_LENGTH = 200;

const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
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
    } | null>(null);
    const [showPinnedMessages, setShowPinnedMessages] = useState(false);
    const [showMemberList, setShowMemberList] = useState(false);
    const [memberMap, setMemberMap] = useState<Record<string, boolean> | undefined>(undefined);
    const [channelIsPublic, setChannelIsPublic] = useState(false);
    const [pendingFiles, setPendingFiles] = useState<FileWithPreview[]>([]);
    const [spoilerMode, setSpoilerMode] = useState(false);
    const [dragOver, setDragOver] = useState(false);
    const [replyTarget, setReplyTarget] = useState<MessageDocument | null>(null);
    const messageEndRef = useRef<HTMLDivElement>(null);
    const chatMessageRef = useRef<HTMLDivElement>(null);
    const sentinelRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const isNearBottomRef = useRef(true);
    const prevScrollHeightRef = useRef<number>(0);
    const dispatch = useAppDispatch();

    const channelId = useAppSelector((state) => state.channel.channelId);
    const channelName = useAppSelector((state) => state.channel.channelName);
    const isDirectMessage = useAppSelector((state) => state.channel.isDM);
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
    const { uploadFiles, uploading, progress, error: uploadError, validateFiles } = useFileUpload();
    const { users } = useUsers();
    const { typingUsers, sendTyping, clearTyping } = useTypingIndicator(channelId);
    const markAsRead = useMarkAsRead();

    // Mention autocomplete state
    const [mentionQuery, setMentionQuery] = useState("");
    const [mentionVisible, setMentionVisible] = useState(false);
    const [mentionIndex, setMentionIndex] = useState(0);
    const mentionStartRef = useRef<number | null>(null);
    const mentionedUidsRef = useRef<Set<string>>(new Set());

    const displayMessages = (searchQuery.trim() ? filteredMessages : messages).filter(
        (message) => !message.deleted
    );
    const canSend = Boolean(channelId && user && (inputText.trim() || pendingFiles.length > 0));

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
        mentionedUidsRef.current.clear();
        setMentionVisible(false);
        setShowMemberList(false);
        setReplyTarget(null);
    }, [channelId]);

    useEffect(() => {
        if (!isMobileViewport || mobileView === "chat") return;

        setShowPinnedMessages(false);
        setShowMemberList(false);
    }, [isMobileViewport, mobileView]);

    // Listen to channel document for member map
    useEffect(() => {
        if (!channelId) {
            setMemberMap(undefined);
            setChannelIsPublic(false);
            return;
        }
        const channelRef = doc(db, "channels", channelId);
        const unsubscribe = onSnapshot(channelRef, (snapshot) => {
            const data = snapshot.data();
            setMemberMap((data?.members as Record<string, boolean>) ?? undefined);
            setChannelIsPublic(data?.isPublic === true);
        });
        return unsubscribe;
    }, [channelId]);

    useLayoutEffect(() => {
        if (!channelId) {
            return;
        }

        const latestMessage = messages[messages.length - 1];
        markAsRead({
            id: channelId,
            lastMessageAt: latestMessage?.createdAt ?? null,
        });
    }, [channelId, messages, markAsRead]);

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

    const handleFilesSelected = useCallback(
        (files: FileList | File[]) => {
            const { valid, errors } = validateFiles(files);
            for (const err of errors) {
                dispatch(addToast({ kind: "error", message: err }));
            }
            if (valid.length > 0) {
                setPendingFiles((prev) => {
                    const combined = [...prev, ...valid];
                    if (combined.length > 5) {
                        dispatch(
                            addToast({
                                kind: "error",
                                message: "一度に添付できるファイルは最大5件です。",
                            })
                        );
                        return prev;
                    }
                    return combined;
                });
            }
        },
        [validateFiles, dispatch]
    );

    const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (uploading) return;
        if (e.target.files && e.target.files.length > 0) {
            handleFilesSelected(e.target.files);
        }
        e.target.value = "";
    };

    const removePendingFile = (id: string) => {
        setPendingFiles((prev) => {
            const removed = prev.find((f) => f.id === id);
            if (removed?.previewUrl) {
                URL.revokeObjectURL(removed.previewUrl);
            }
            return prev.filter((f) => f.id !== id);
        });
    };

    const handleDragOver = useCallback(
        (e: React.DragEvent) => {
            e.preventDefault();
            if (channelId && !uploading) setDragOver(true);
        },
        [channelId, uploading]
    );

    const handleDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setDragOver(false);
    }, []);

    const handleDrop = useCallback(
        (e: React.DragEvent) => {
            e.preventDefault();
            setDragOver(false);
            if (!channelId || uploading) return;
            if (e.dataTransfer.files.length > 0) {
                handleFilesSelected(e.dataTransfer.files);
            }
        },
        [channelId, uploading, handleFilesSelected]
    );

    const doSend = async (
        text: string,
        replyTo: MessageDocument["replyTo"],
        retriesLeft = MAX_RETRIES,
        attachments: { name: string; url: string; type: string; size: number }[] = [],
        mentionedUids: string[] = []
    ) => {
        if (!channelId || !user) return;

        const author = {
            uid: user.uid,
            displayName: user.displayName ?? "不明なユーザー",
            photoUrl: user.photo,
        };

        try {
            const { text: displayText, textFileUrl } = await buildMessageTextData(text);
            const channelRef = doc(db, "channels", channelId);
            const messageRef = doc(collection(db, "channels", channelId, "messages"));
            const channelSnapshot = await getDoc(channelRef);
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
            }

            await setDoc(messageRef, messageData);
            clearTyping();
            try {
                await updateDoc(channelRef, {
                    lastMessageAt: serverTimestamp(),
                });
            } catch (channelUpdateError) {
                console.error("チャンネル更新時刻の更新に失敗:", channelUpdateError);
            }
            setInputText("");
            setSendError(null);
            setRetryPayload(null);
            setReplyTarget(null);
        } catch (err) {
            console.error("メッセージ送信に失敗:", err);
            if (retriesLeft > 0) {
                setSendError(`送信に失敗しました。リトライ中… (残り${retriesLeft}回)`);
                await new Promise((r) => setTimeout(r, 1000));
                return doSend(text, replyTo, retriesLeft - 1, attachments, mentionedUids);
            }
            setSendError("送信に失敗しました。「再送信」ボタンで再試行できます。");
            setRetryPayload({ text, replyTo });
            dispatch(addToast({ kind: "error", message: "メッセージの送信に失敗しました" }));
        }
    };

    const sendMessage = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setSendError(null);
        const trimmedMessage = inputText.trim();

        if (!channelId || !user) return;
        if (!trimmedMessage && pendingFiles.length === 0) return;

        // Upload files first if any
        let attachments: { name: string; url: string; type: string; size: number; spoiler?: boolean }[] = [];
        if (pendingFiles.length > 0) {
            try {
                attachments = await uploadFiles(channelId, pendingFiles);
                if (spoilerMode) {
                    attachments = attachments.map(a => ({ ...a, spoiler: true }));
                }
                // Clean up preview URLs
                for (const f of pendingFiles) {
                    if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
                }
                setPendingFiles([]);
                setSpoilerMode(false);
            } catch {
                // error is set inside useFileUpload
                return;
            }
        }

        const uids = Array.from(mentionedUidsRef.current);
        mentionedUidsRef.current.clear();
        setMentionVisible(false);
        await doSend(
            trimmedMessage || "",
            replyTarget ? buildReplyPreview(replyTarget) : undefined,
            MAX_RETRIES,
            attachments,
            uids
        );
    };

    const handleRetry = () => {
        if (retryPayload) {
            doSend(retryPayload.text, retryPayload.replyTo);
        }
    };

    const handleEditMessage = async (message: MessageDocument, newText: string) => {
        if (!channelId || !user) return;
        try {
            const msgRef = doc(db, "channels", channelId, "messages", message.id);
            const { text, textFileUrl } = await buildMessageTextData(newText);
            await updateDoc(
                msgRef,
                buildEditedMessagePayload(
                    message,
                    { text, textFileUrl },
                    serverTimestamp(),
                    deleteField()
                )
            );
        } catch {
            dispatch(addToast({ kind: "error", message: "メッセージの編集に失敗しました" }));
        }
    };

    const handleDeleteMessage = async (message: MessageDocument) => {
        if (!channelId) return;
        try {
            const msgRef = doc(db, "channels", channelId, "messages", message.id);
            await updateDoc(msgRef, buildDeletedMessagePayload(message, serverTimestamp()));
        } catch {
            dispatch(addToast({ kind: "error", message: "メッセージの削除に失敗しました" }));
        }
    };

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

    const handlePinMessage = async (messageId: string, pinned: boolean) => {
        if (!channelId) return;
        const message = messages.find((m) => m.id === messageId);
        if (!message) return;
        try {
            const msgRef = doc(db, "channels", channelId, "messages", messageId);
            await updateDoc(
                msgRef,
                buildPinnedMessagePayload(
                    message,
                    pinned,
                    pinned ? serverTimestamp() : null,
                    serverTimestamp()
                )
            );
        } catch {
            dispatch(addToast({ kind: "error", message: "ピン留めの更新に失敗しました" }));
        }
    };

    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const detectMentionQuery = useCallback((textarea: HTMLTextAreaElement) => {
        const cursorPos = textarea.selectionStart;
        const textBefore = textarea.value.slice(0, cursorPos);

        // Look backwards for @ that starts a mention
        const lastAt = textBefore.lastIndexOf("@");
        if (lastAt === -1) {
            setMentionVisible(false);
            return;
        }

        // @ must be at start or preceded by whitespace
        if (lastAt > 0 && !/\s/.test(textBefore[lastAt - 1])) {
            setMentionVisible(false);
            return;
        }

        const partial = textBefore.slice(lastAt + 1);
        // No spaces allowed in the mention query (means mention ended)
        if (partial.includes(" ") || partial.includes("\n")) {
            setMentionVisible(false);
            return;
        }

        mentionStartRef.current = lastAt;
        setMentionQuery(partial);
        setMentionIndex(0);
        setMentionVisible(true);
    }, []);

    const handleMentionSelect = useCallback((user: UserInfo) => {
        const textarea = textareaRef.current;
        if (!textarea || mentionStartRef.current === null) return;

        const start = mentionStartRef.current;
        const cursorPos = textarea.selectionStart;
        const before = inputText.slice(0, start);
        const after = inputText.slice(cursorPos);
        const mention = `@${user.displayName} `;
        const newText = before + mention + after;

        setInputText(newText);
        mentionedUidsRef.current.add(user.uid);
        setMentionVisible(false);
        mentionStartRef.current = null;

        // Restore cursor position after React re-render
        requestAnimationFrame(() => {
            const newPos = start + mention.length;
            textarea.selectionStart = newPos;
            textarea.selectionEnd = newPos;
            textarea.focus();
        });
    }, [inputText, setInputText]);

    const getFilteredMentionUsers = useCallback(() => {
        return users
            .filter((u) =>
                u.displayName.toLowerCase().includes(mentionQuery.toLowerCase())
            )
            .slice(0, MAX_SUGGESTIONS);
    }, [users, mentionQuery]);

    const adjustTextareaHeight = useCallback(() => {
        const textarea = textareaRef.current;
        if (!textarea) return;
        textarea.style.height = "auto";
        textarea.style.height = `${textarea.scrollHeight}px`;
    }, []);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (mentionVisible) {
            const filtered = getFilteredMentionUsers();
            if (e.key === "ArrowDown") {
                e.preventDefault();
                setMentionIndex((prev) => (prev + 1) % filtered.length);
                return;
            }
            if (e.key === "ArrowUp") {
                e.preventDefault();
                setMentionIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
                return;
            }
            if (e.key === "Enter" || e.key === "Tab") {
                if (filtered.length > 0) {
                    e.preventDefault();
                    handleMentionSelect(filtered[mentionIndex]);
                    return;
                }
            }
            if (e.key === "Escape") {
                e.preventDefault();
                setMentionVisible(false);
                return;
            }
        }

        if (e.key === "Enter" && !e.shiftKey) {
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
                                key={msg.id}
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

            {pendingFiles.length > 0 && (
                <div className="chatFilePreview">
                    {pendingFiles.map((f) => (
                        <div key={f.id} className="chatFilePreviewItem">
                            {f.previewUrl ? (
                                <img
                                    src={f.previewUrl}
                                    alt={f.file.name}
                                    className="chatFilePreviewThumb"
                                />
                            ) : (
                                <InsertDriveFileIcon className="chatFilePreviewIcon" />
                            )}
                            <div className="chatFilePreviewInfo">
                                <span className="chatFilePreviewName">{f.file.name}</span>
                                <span className="chatFilePreviewSize">
                                    {formatFileSize(f.file.size)}
                                </span>
                            </div>
                            <button
                                type="button"
                                className="chatFilePreviewRemove"
                                onClick={() => removePendingFile(f.id)}
                                aria-label={`${f.file.name}を削除`}
                            >
                                <CloseIcon fontSize="small" />
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {uploading && (
                <div className="chatUploadProgress">
                    <div
                        className="chatUploadProgressBar"
                        style={{ width: `${progress}%` }}
                    />
                    <span className="chatUploadProgressText">
                        アップロード中… {progress}%
                    </span>
                </div>
            )}

            {uploadError && (
                <div className="chatSendError" role="alert">
                    <p>{uploadError}</p>
                </div>
            )}

            <TypingIndicator typingUsers={typingUsers} />

            <div className="chatInput">
                <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/gif,image/webp,application/pdf,text/plain"
                    onChange={handleFileInputChange}
                    style={{ display: "none" }}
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
                <form onSubmit={sendMessage} aria-label="メッセージ送信" style={{ position: "relative" }}>
                    <MentionAutocomplete
                        users={users}
                        queryText={mentionQuery}
                        visible={mentionVisible}
                        selectedIndex={mentionIndex}
                        onSelect={handleMentionSelect}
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
                                detectMentionQuery(e.target);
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
