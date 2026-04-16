import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import Chat from "./Chat";
import type { MessageDocument } from "../../Types";

const dispatch = vi.fn();

const mockState = {
    channel: {
        channelId: "channel-1",
        channelName: "general",
        isDM: false,
    },
    user: {
        user: {
            uid: "user-1",
            photo: null,
            email: "user@example.com",
            displayName: "Test User",
        },
    },
};

let messages: MessageDocument[] = [];

vi.mock("../../app/hooks", () => ({
    useAppDispatch: () => dispatch,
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

vi.mock("../../hooks/useMessageSearch", () => ({
    default: (items: MessageDocument[]) => ({
        query: "",
        setQuery: vi.fn(),
        filteredMessages: items.filter((message) => !message.deleted),
        isFiltering: false,
    }),
}));

vi.mock("../../hooks/useDraft", () => ({
    default: () => ["", vi.fn()],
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
    addDoc: vi.fn(),
    collection: vi.fn(),
    serverTimestamp: vi.fn(),
    doc: vi.fn(),
    updateDoc: vi.fn(),
    deleteField: vi.fn(),
    onSnapshot: vi.fn(() => vi.fn()),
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
    beforeEach(() => {
        messages = [];
        dispatch.mockClear();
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
