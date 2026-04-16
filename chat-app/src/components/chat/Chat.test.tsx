import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
    collection,
    doc,
    getDoc,
    onSnapshot,
    serverTimestamp,
    setDoc,
    updateDoc,
} from "firebase/firestore";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import Chat from "./Chat";

const dispatchMock = vi.fn();
const setInputTextMock = vi.fn();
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
    ui: {
        theme: "dark",
        sidebarOpen: false,
        toasts: [],
        createChannelModalOpen: false,
    },
};

const setDocMock = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock("../../app/hooks", () => ({
    useAppDispatch: () => dispatchMock,
    useAppSelector: (selector: (state: typeof mockState) => unknown) =>
        selector(mockState),
}));

vi.mock("../../hooks/useSubCollection", () => ({
    default: () => ({
        subDocuments: [],
        loading: false,
        error: null,
        loadMore: vi.fn(),
        hasMore: false,
        loadingMore: false,
    }),
}));

vi.mock("../../hooks/useMessageSearch", () => ({
    default: (messages: unknown[]) => ({
        query: "",
        setQuery: vi.fn(),
        filteredMessages: messages,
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
        progress: 0,
        error: null,
        validateFiles: () => ({ valid: [], errors: [] }),
    }),
}));

vi.mock("../../hooks/useUsers", () => ({
    default: () => ({
        users: [],
        loading: false,
    }),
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

vi.mock("./ChatMessage", () => ({
    default: () => <div data-testid="chat-message" />,
}));

vi.mock("./MentionAutocomplete", () => ({
    MAX_SUGGESTIONS: 5,
    default: () => null,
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
}));

describe("Chat", () => {
    const mockedGetDoc = vi.mocked(getDoc);
    const mockedCollection = vi.mocked(collection);
    const mockedDoc = vi.mocked(doc);
    const mockedOnSnapshot = vi.mocked(onSnapshot);
    const mockedSetDoc = vi.mocked(setDoc);
    const mockedUpdateDoc = vi.mocked(updateDoc);

    beforeEach(() => {
        vi.stubGlobal(
            "IntersectionObserver",
            vi.fn(() => ({
                observe: vi.fn(),
                disconnect: vi.fn(),
                unobserve: vi.fn(),
            }))
        );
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
});
