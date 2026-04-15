import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ChatMessage from "./ChatMessage";
import { MessageDocument } from "../../Types";

vi.mock("../../hooks/useReactions", () => ({
    default: () => ({
        reactions: [],
        toggleReaction: vi.fn(),
    }),
}));

vi.mock("../../app/hooks", () => ({
    useAppSelector: (selector: (state: unknown) => unknown) =>
        selector({
            channel: { channelId: "channel-1" },
            user: { user: { uid: "user-1" } },
        }),
}));

vi.mock("./ReactionBar", () => ({
    default: () => <div data-testid="reaction-bar" />,
}));

vi.mock("./ReactionPicker", () => ({
    default: () => <button type="button">reaction picker</button>,
}));

vi.mock("../../firebase", () => ({
    storage: {},
}));

vi.mock("firebase/storage", () => ({
    ref: vi.fn(),
    getBlob: vi.fn(),
}));

const createMessage = (overrides?: Partial<MessageDocument>): MessageDocument => ({
    id: "message-1",
    text: "reply body",
    author: {
        uid: "user-1",
        displayName: "Taro",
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
});

describe("ChatMessage", () => {
    it("renders reply metadata and lets the user choose the message as a reply target", async () => {
        const onReply = vi.fn();
        const message = createMessage({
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
});
