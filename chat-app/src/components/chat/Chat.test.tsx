import { render, screen } from "@testing-library/react";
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
import Chat from "./Chat";
import type { MessageDocument } from "../../Types";

const dispatchMock = vi.fn();
const setInputTextMock = vi.fn();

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
    default: () => ({
        subDocuments: messages,
        loading: false,
        error: null,
        loadMore: vi.fn(),
        hasMore: false,
        loadingMore: false,
    }),
}));

vi.mock("../../hooks/useChannels", () => ({
    default: () => ({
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
    default: (items: MessageDocument[]) => ({
        query: "",
        setQuery: vi.fn(),
        filteredMessages: items.filter((message) => !message.deleted),
        isFiltering: false,
    }),
}));

vi.mock("../../hooks/useDraft", () => ({
    default: () => ["hello public channel", setInputTextMock],
}));

vi.mock("../../hooks/useFileUpload", () => ({
    default: () => ({
        uploadFiles: vi.fn(),
        uploading: false,
        progress: {},
        error: null,
        validateFiles: () => ({ valid: [], errors: [] }),
    }),
}));

vi.mock("../../hooks/useUsers", () => ({
    default: () => ({ users: [] }),
}));

vi.mock("../../hooks/useTypingIndicator", () => ({
    default: () => ({
        typingUsers: [],
        sendTyping: vi.fn(),
        clearTyping: vi.fn(),
    }),
}));

vi.mock("../../hooks/useMarkAsRead", () => ({
    default: () => vi.fn(),
}));

vi.mock("./ChatHeader", () => ({
    default: () => <div data-testid="chat-header" />,
}));

vi.mock("./MentionAutocomplete", () => ({
    default: () => null,
    MAX_SUGGESTIONS: 5,
}));

vi.mock("./ChatMessage", () => ({
    default: ({ message }: { message: MessageDocument }) => (
        <article data-testid="chat-message">{message.text}</article>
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
        });
        return vi.fn();
    }),
    serverTimestamp: vi.fn(() => "server-timestamp"),
    setDoc: setDocMock,
    updateDoc: vi.fn(),
    deleteField: vi.fn(() => "delete-field"),
    addDoc: vi.fn(),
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
});
