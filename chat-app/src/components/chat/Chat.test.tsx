import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
    collection,
    doc,
    getDoc,
    onSnapshot,
    setDoc,
    updateDoc,
} from "firebase/firestore";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { Chat } from "./Chat";
import type { MessageDocument } from "../../Types";

const dispatchMock = vi.fn();
const setInputTextMock = vi.fn();
const uploadFilesMock = vi.hoisted(() => vi.fn());
const pendingFilesRef = vi.hoisted(() => ({
    current: [] as Array<{ file: File; previewUrl: string | null; id: string }>,
}));
const clearPendingFilesMock = vi.hoisted(() => vi.fn());

const mockState = {
    channel: {
        channelId: "channel-1",
    },
    user: {
        user: {
            uid: "user-1",
            photoUrl: null,
            email: "user@example.com",
            displayName: "Test User",
        },
    },
    ui: {
        theme: "dark",
        sidebarOpen: false,
        toasts: [],
        createChannelModalOpen: false,
    },
};

let messages: MessageDocument[] = [];

const setDocMock = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock("../../app/hooks", () => ({
    useAppDispatch: () => dispatchMock,
    useAppSelector: (selector: (state: typeof mockState) => unknown) =>
        selector(mockState),
}));

vi.mock("../../hooks/useSubCollection", () => ({
    useSubCollection: () => ({
        subDocuments: messages,
        loading: false,
        error: null,
        loadMore: vi.fn(),
        hasMore: false,
        loadingMore: false,
    }),
}));

vi.mock("../../hooks/useChannels", () => ({
    useChannels: () => ({
        documents: [
            {
                id: "channel-1",
                channelName: "general",
                description: "",
                createdBy: "owner-1",
                members: { "owner-1": true, "user-1": true },
                archived: false,
                isPublic: true,
                isDM: false,
                createdAt: null,
                lastMessageAt: null,
            },
        ],
        loading: false,
        error: null,
    }),
}));

vi.mock("../../hooks/useMessageSearch", () => ({
    useMessageSearch: (items: MessageDocument[]) => ({
        query: "",
        setQuery: vi.fn(),
        filteredMessages: items.filter((message) => !message.deleted),
        isFiltering: false,
    }),
}));

vi.mock("../../hooks/useDraft", () => ({
    useDraft: () => ["hello public channel", setInputTextMock],
}));

vi.mock("../../hooks/useFileUpload", () => ({
    useFileUpload: () => ({
        uploadFiles: uploadFilesMock,
        uploading: false,
        progress: {},
        error: null,
        validateFiles: () => ({ valid: [], errors: [] }),
    }),
}));

vi.mock("../../hooks/useFileAttachments", () => ({
    useFileAttachments: () => ({
        pendingFiles: pendingFilesRef.current,
        clearPendingFiles: clearPendingFilesMock,
        dragOver: false,
        removePendingFile: vi.fn(),
        onFileInputChange: vi.fn(),
        onDragOver: vi.fn(),
        onDragLeave: vi.fn(),
        onDrop: vi.fn(),
    }),
}));

vi.mock("../../hooks/useUsers", () => ({
    useUsers: () => ({ users: [] }),
}));

vi.mock("../../hooks/useTypingIndicator", () => ({
    useTypingIndicator: () => ({
        typingUsers: [],
        sendTyping: vi.fn(),
        clearTyping: vi.fn(),
    }),
}));

vi.mock("../../hooks/useMarkAsRead", () => ({
    useMarkAsRead: () => vi.fn(),
}));

vi.mock("../../hooks/usePinnedMessages", () => ({
    usePinnedMessages: () => ({ pinnedMessages: [], loading: false }),
}));

vi.mock("./ChatHeader", () => ({
    ChatHeader: () => <div data-testid="chat-header" />,
}));

vi.mock("./MentionAutocomplete", () => ({
    MentionAutocomplete: () => null,
    MAX_SUGGESTIONS: 5,
}));

vi.mock("./ChatMessage", () => ({
    ChatMessage: ({
        message,
        onReply,
    }: {
        message: MessageDocument;
        onReply: (message: MessageDocument) => void;
    }) => (
        <article data-testid="chat-message">
            <span>{message.text}</span>
            <button
                type="button"
                onClick={() => onReply(message)}
                aria-label={`reply-to-${message.id}`}
            >
                reply
            </button>
        </article>
    ),
}));

vi.mock("../../firebase", () => ({
    db: {},
    storage: {},
}));

vi.mock("firebase/firestore", () => ({
    collection: vi.fn((...args) => ({ kind: "collection", args })),
    doc: vi.fn((...args) => ({ kind: "doc", args })),
    getDoc: vi.fn(),
    onSnapshot: vi.fn((_ref, next) => {
        next?.({
            data: () => ({
                isPublic: true,
                members: {
                    "owner-1": true,
                },
            }),
            docs: [],
        });
        return vi.fn();
    }),
    serverTimestamp: vi.fn(() => "server-timestamp"),
    setDoc: setDocMock,
    updateDoc: vi.fn(),
    deleteField: vi.fn(() => "delete-field"),
    addDoc: vi.fn(),
    query: vi.fn((...args) => ({ kind: "query", args })),
    where: vi.fn((...args) => ({ kind: "where", args })),
    documentId: vi.fn(() => "__name__"),
}));

vi.mock("firebase/storage", () => ({
    ref: vi.fn(),
    uploadBytes: vi.fn(),
    getDownloadURL: vi.fn(),
}));

const createMessage = (overrides: Partial<MessageDocument>): MessageDocument =>
    ({
        id: "message-1",
        text: "Hello",
        author: {
            uid: "user-1",
            displayName: "Test User",
            photoUrl: null,
        },
        mentioned: [],
        edited: false,
        deleted: false,
        pinned: false,
        pinnedAt: null,
        createdAt: null,
        updatedAt: null,
        ...overrides,
    }) as MessageDocument;

describe("Chat", () => {
    const mockedGetDoc = vi.mocked(getDoc);
    const mockedCollection = vi.mocked(collection);
    const mockedDoc = vi.mocked(doc);
    const mockedOnSnapshot = vi.mocked(onSnapshot);
    const mockedSetDoc = vi.mocked(setDoc);
    const mockedUpdateDoc = vi.mocked(updateDoc);

    beforeEach(() => {
        messages = [];
        vi.stubGlobal(
            "matchMedia",
            vi.fn().mockReturnValue({
                matches: false,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
            })
        );
        vi.stubGlobal(
            "IntersectionObserver",
            class {
                observe = vi.fn();
                disconnect = vi.fn();
                unobserve = vi.fn();
            }
        );
        Element.prototype.scrollIntoView = vi.fn();
        setDocMock.mockClear();
        setDocMock.mockResolvedValue(undefined);
        uploadFilesMock.mockReset();
        clearPendingFilesMock.mockReset();
        pendingFilesRef.current = [];
        dispatchMock.mockClear();
        setInputTextMock.mockClear();
        mockedUpdateDoc.mockResolvedValue(undefined as never);
        mockedGetDoc.mockResolvedValue({
            data: () => ({
                isPublic: true,
                members: {
                    "owner-1": true,
                },
            }),
        } as never);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.clearAllMocks();
    });

    it("adds the current user to a public channel when posting for the first time", async () => {
        render(<Chat />);

        await userEvent.click(screen.getByRole("button", { name: "送信" }));

        expect(mockedGetDoc).toHaveBeenCalledTimes(1);
        // First setDoc: member join (merge), Second setDoc: message create
        expect(mockedSetDoc).toHaveBeenCalledTimes(2);
        expect(mockedSetDoc).toHaveBeenNthCalledWith(
            1,
            expect.objectContaining({ kind: "doc" }),
            {
                members: {
                    "user-1": true,
                },
            },
            { merge: true }
        );
        expect(mockedUpdateDoc).toHaveBeenCalledTimes(1);
        expect(setInputTextMock).toHaveBeenCalledWith("");
        expect(mockedCollection).toHaveBeenCalled();
        expect(mockedDoc).toHaveBeenCalled();
        expect(mockedOnSnapshot).toHaveBeenCalled();
    });

    it("keeps non-deleted messages visible while hiding deleted ones", () => {
        messages = [
            createMessage({ id: "visible", text: "Visible message" }),
            createMessage({
                id: "deleted",
                text: "Deleted message",
                deleted: true,
            }),
        ];

        render(<Chat />);

        expect(screen.getByText("Visible message")).toBeInTheDocument();
        expect(
            screen.queryByText("Deleted message")
        ).not.toBeInTheDocument();
    });

    it("shows the empty state when only deleted messages remain", () => {
        messages = [
            createMessage({
                id: "deleted",
                text: "Deleted message",
                deleted: true,
            }),
        ];

        render(<Chat />);

        expect(
            screen.getByText("まだメッセージがありません。最初のメッセージを送信しましょう！")
        ).toBeInTheDocument();
        expect(screen.queryByTestId("chat-message")).not.toBeInTheDocument();
    });

    it("surfaces a humanized error and suppresses the retry button on non-retryable failures", async () => {
        mockedGetDoc.mockResolvedValue({
            data: () => ({
                isPublic: true,
                members: { "owner-1": true, "user-1": true },
            }),
        } as never);
        const permissionError = Object.assign(new Error("denied"), {
            code: "permission-denied",
        });
        setDocMock.mockRejectedValueOnce(permissionError);

        render(<Chat />);
        await userEvent.click(screen.getByRole("button", { name: "送信" }));

        await waitFor(() => {
            expect(dispatchMock).toHaveBeenCalled();
        });
        const toastAction = dispatchMock.mock.calls
            .map((call) => call[0])
            .find(
                (action: unknown) =>
                    typeof action === "object" &&
                    action !== null &&
                    "type" in action &&
                    String((action as { type: string }).type).startsWith("ui/")
            );
        expect(toastAction).toMatchObject({
            payload: expect.objectContaining({
                kind: "error",
                message: expect.stringContaining("権限がありません"),
            }),
        });
        expect(
            await screen.findByText(/権限がありません/)
        ).toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "再送信" })
        ).not.toBeInTheDocument();
        expect(setInputTextMock).not.toHaveBeenCalled();
    });

    it("offers a retry button when the failure is retryable and the user clicks to retry", async () => {
        mockedGetDoc.mockResolvedValue({
            data: () => ({
                isPublic: true,
                members: { "owner-1": true, "user-1": true },
            }),
        } as never);
        const unavailableError = Object.assign(new Error("down"), {
            code: "unavailable",
        });
        setDocMock
            .mockRejectedValueOnce(unavailableError)
            .mockRejectedValueOnce(unavailableError)
            .mockRejectedValueOnce(unavailableError);

        render(<Chat />);
        await userEvent.click(screen.getByRole("button", { name: "送信" }));

        const retryButton = await screen.findByRole(
            "button",
            { name: "再送信" },
            { timeout: 5000 }
        );
        setDocMock.mockResolvedValueOnce(undefined);
        await userEvent.click(retryButton);

        await waitFor(
            () => {
                expect(setInputTextMock).toHaveBeenCalledWith("");
            },
            { timeout: 5000 }
        );
    }, 15000);

    it("shows the reply preview when a message's reply action fires and clears it on cancel", async () => {
        messages = [
            createMessage({
                id: "m-reply",
                text: "target message",
                author: {
                    uid: "someone-else",
                    displayName: "Hanako",
                    photoUrl: null,
                },
            }),
        ];

        render(<Chat />);

        await userEvent.click(
            screen.getByRole("button", { name: "reply-to-m-reply" })
        );

        const replyLabel = screen.getByText("Hanako に返信");
        expect(replyLabel).toBeInTheDocument();
        const preview = replyLabel.closest(".chatReplyPreview");
        expect(preview).not.toBeNull();
        expect(preview).toHaveTextContent("target message");

        await userEvent.click(
            screen.getByRole("button", { name: "返信を取り消す" })
        );

        expect(screen.queryByText("Hanako に返信")).not.toBeInTheDocument();
    });

    it("uploads pending files and attaches their metadata to the outgoing message", async () => {
        mockedGetDoc.mockResolvedValue({
            data: () => ({
                isPublic: true,
                members: { "owner-1": true, "user-1": true },
            }),
        } as never);
        pendingFilesRef.current = [
            {
                id: "pf-1",
                previewUrl: null,
                file: new File([new Uint8Array([1])], "a.png", {
                    type: "image/png",
                }),
            },
        ];
        uploadFilesMock.mockResolvedValue([
            {
                url: "https://cdn.example.com/a.png",
                name: "a.png",
                type: "image/png",
                size: 1,
            },
        ]);

        render(<Chat />);
        await act(async () => {
            await userEvent.click(screen.getByRole("button", { name: "送信" }));
        });

        await waitFor(() => {
            expect(uploadFilesMock).toHaveBeenCalledWith(
                "channel-1",
                pendingFilesRef.current
            );
        });
        expect(clearPendingFilesMock).toHaveBeenCalled();

        const messagePayload = setDocMock.mock.calls
            .map((call) => call[1] as Record<string, unknown>)
            .find((payload) => Array.isArray(payload?.attachments));
        expect(messagePayload).toBeDefined();
        expect(messagePayload?.attachments).toEqual([
            {
                url: "https://cdn.example.com/a.png",
                name: "a.png",
                type: "image/png",
                size: 1,
            },
        ]);
    });

    it("preserves attachments across a manual retry without re-uploading (REV-003)", async () => {
        mockedGetDoc.mockResolvedValue({
            data: () => ({
                isPublic: true,
                members: { "owner-1": true, "user-1": true },
            }),
        } as never);
        pendingFilesRef.current = [
            {
                id: "pf-1",
                previewUrl: null,
                file: new File([new Uint8Array([1])], "a.png", {
                    type: "image/png",
                }),
            },
        ];
        uploadFilesMock.mockResolvedValue([
            {
                url: "https://cdn.example.com/a.png",
                name: "a.png",
                type: "image/png",
                size: 1,
            },
        ]);
        const unavailableError = Object.assign(new Error("down"), {
            code: "unavailable",
        });
        setDocMock
            .mockRejectedValueOnce(unavailableError)
            .mockRejectedValueOnce(unavailableError)
            .mockRejectedValueOnce(unavailableError);

        render(<Chat />);
        await userEvent.click(screen.getByRole("button", { name: "送信" }));

        const retryButton = await screen.findByRole(
            "button",
            { name: "再送信" },
            { timeout: 5000 }
        );

        setDocMock.mockResolvedValueOnce(undefined);
        await userEvent.click(retryButton);

        await waitFor(
            () => {
                expect(setInputTextMock).toHaveBeenCalledWith("");
            },
            { timeout: 5000 }
        );

        const messagePayloads = setDocMock.mock.calls
            .map((call) => call[1] as Record<string, unknown>)
            .filter((payload) => Array.isArray(payload?.attachments));
        expect(messagePayloads.length).toBeGreaterThan(0);
        for (const payload of messagePayloads) {
            expect(payload.attachments).toEqual([
                {
                    url: "https://cdn.example.com/a.png",
                    name: "a.png",
                    type: "image/png",
                    size: 1,
                },
            ]);
        }

        expect(uploadFilesMock).toHaveBeenCalledTimes(1);
    }, 15000);
});
