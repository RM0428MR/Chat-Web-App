import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ChatMessage from "./ChatMessage";
import type { MessageDocument } from "../../Types";

const mockState = {
    channel: { channelId: "channel-1" },
    user: {
        user: {
            uid: "user-1",
            photoUrl: null,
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

const createMessage = (overrides?: Partial<MessageDocument>): MessageDocument =>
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
                onReply={vi.fn()}
            />
        );

        expect(container).toBeEmptyDOMElement();
    });

    it("renders reply metadata and lets the user choose the message as a reply target", async () => {
        const onReply = vi.fn();
        const message = createMessage({
            text: "reply body",
            replyTo: {
                id: "message-0",
                text: "original message",
                authorDisplayName: "Hanako",
                deleted: false,
            },
        });

        render(
            <ChatMessage
                message={message}
                isOwn
                onEdit={vi.fn()}
                onDelete={vi.fn()}
                onPin={vi.fn()}
                onReply={onReply}
            />
        );

        expect(screen.getByLabelText("返信元メッセージ")).toBeInTheDocument();
        expect(screen.getByText("Hanako")).toBeInTheDocument();
        expect(screen.getByText("original message")).toBeInTheDocument();

        await userEvent.click(
            screen.getByRole("button", { name: "メッセージに返信" })
        );

        expect(onReply).toHaveBeenCalledWith(message);
    });

    it("shows a deleted placeholder when the replied-to message was removed", () => {
        render(
            <ChatMessage
                message={createMessage({
                    replyTo: {
                        id: "message-0",
                        text: "",
                        authorDisplayName: "Hanako",
                        deleted: true,
                    },
                })}
                isOwn={false}
                onEdit={vi.fn()}
                onDelete={vi.fn()}
                onPin={vi.fn()}
                onReply={vi.fn()}
            />
        );

        expect(screen.getByText("このメッセージは削除されました")).toBeInTheDocument();
    });

    it("highlights mentions without swallowing trailing punctuation", () => {
        const { container } = render(
            <ChatMessage
                message={createMessage({ text: "こんにちは @hanako. よろしく" })}
                isOwn={false}
                onEdit={vi.fn()}
                onDelete={vi.fn()}
                onPin={vi.fn()}
                onReply={vi.fn()}
            />
        );

        const mention = screen.getByText("@hanako");
        expect(mention).toHaveClass("mention");
        expect(container).toHaveTextContent("こんにちは @hanako. よろしく");
        expect(screen.queryByText("@hanako.")).not.toBeInTheDocument();
    });
});
