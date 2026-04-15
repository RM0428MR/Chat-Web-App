import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ChatMessage from "./ChatMessage";
import type { MessageDocument } from "../../Types";

const mockState = {
    channel: { channelId: "channel-1" },
    user: {
        user: {
            uid: "user-1",
            photo: null,
            email: "user@example.com",
            displayName: "Test User",
        },
    },
};

vi.mock("../../app/hooks", () => ({
    useAppSelector: (selector: (state: typeof mockState) => unknown) =>
        selector(mockState),
}));

vi.mock("../../hooks/useReactions", () => ({
    default: () => ({
        reactions: [],
        toggleReaction: vi.fn(),
    }),
}));

vi.mock("./ReactionPicker", () => ({
    default: () => <div data-testid="reaction-picker" />,
}));

vi.mock("./ReactionBar", () => ({
    default: () => <div data-testid="reaction-bar" />,
}));

vi.mock("../../firebase", () => ({
    storage: {},
}));

vi.mock("firebase/storage", () => ({
    ref: vi.fn(),
    getBlob: vi.fn(),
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

describe("ChatMessage", () => {
    it("hides deleted messages instead of rendering a placeholder", () => {
        const { container } = render(
            <ChatMessage
                message={createMessage({ deleted: true })}
                isOwn={true}
                onEdit={vi.fn()}
                onDelete={vi.fn()}
                onPin={vi.fn()}
            />
        );

        expect(container).toBeEmptyDOMElement();
    });
});
