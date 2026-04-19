import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import ChatMessage from "./ChatMessage";
import type { MessageDocument } from "../../Types";

beforeAll(() => {
    const proto = HTMLDialogElement.prototype as unknown as {
        showModal?: () => void;
        show?: () => void;
        close?: () => void;
    };
    if (typeof proto.showModal !== "function") {
        proto.showModal = function (this: HTMLDialogElement) {
            this.setAttribute("open", "");
            (this as unknown as { open: boolean }).open = true;
        };
    }
    if (typeof proto.show !== "function") {
        proto.show = function (this: HTMLDialogElement) {
            this.setAttribute("open", "");
            (this as unknown as { open: boolean }).open = true;
        };
    }
    if (typeof proto.close !== "function") {
        proto.close = function (this: HTMLDialogElement) {
            this.removeAttribute("open");
            (this as unknown as { open: boolean }).open = false;
        };
    }
});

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

    it("renders image attachments and disables actions when the URL is not https", () => {
        render(
            <ChatMessage
                message={createMessage({
                    attachments: [
                        {
                            url: "https://cdn.example.com/a.png",
                            name: "a.png",
                            type: "image/png",
                            size: 1024,
                        },
                        {
                            url: "javascript:alert(1)",
                            name: "b.png",
                            type: "image/png",
                            size: 2048,
                        },
                    ],
                })}
                isOwn={false}
                onEdit={vi.fn()}
                onDelete={vi.fn()}
                onPin={vi.fn()}
                onReply={vi.fn()}
            />
        );

        const safeImageButton = screen.getByRole("button", { name: "a.png を拡大表示" });
        expect(safeImageButton).not.toBeDisabled();
        expect(screen.getByAltText("a.png")).toHaveAttribute(
            "src",
            "https://cdn.example.com/a.png"
        );

        const unsafeImageButton = screen.getByRole("button", { name: "b.png を拡大表示" });
        expect(unsafeImageButton).toBeDisabled();
        expect(screen.getByText("無効な添付 URL")).toBeInTheDocument();
    });

    it("reveals spoiler image attachments only after the first click", async () => {
        render(
            <ChatMessage
                message={createMessage({
                    attachments: [
                        {
                            url: "https://cdn.example.com/spoiler.png",
                            name: "spoiler.png",
                            type: "image/png",
                            size: 512,
                            spoiler: true,
                        },
                    ],
                })}
                isOwn={false}
                onEdit={vi.fn()}
                onDelete={vi.fn()}
                onPin={vi.fn()}
                onReply={vi.fn()}
            />
        );

        const button = screen.getByRole("button", {
            name: "spoiler.png (ネタバレ - クリックで表示)",
        });
        expect(screen.getByText("ネタバレ注意")).toBeInTheDocument();

        await userEvent.click(button);

        expect(
            screen.queryByRole("button", {
                name: "spoiler.png (ネタバレ - クリックで表示)",
            })
        ).not.toBeInTheDocument();
        expect(screen.queryByText("ネタバレ注意")).not.toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "spoiler.png を拡大表示" })
        ).toBeInTheDocument();
    });

    it("renders non-image attachments with name, size and download action", () => {
        render(
            <ChatMessage
                message={createMessage({
                    attachments: [
                        {
                            url: "https://cdn.example.com/doc.pdf",
                            name: "doc.pdf",
                            type: "application/pdf",
                            size: 2048,
                        },
                    ],
                })}
                isOwn={false}
                onEdit={vi.fn()}
                onDelete={vi.fn()}
                onPin={vi.fn()}
                onReply={vi.fn()}
            />
        );

        expect(screen.getByText("doc.pdf")).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "doc.pdf をダウンロード" })
        ).toBeEnabled();
    });

    it("requires confirmation before invoking onDelete", async () => {
        const onDelete = vi.fn();
        render(
            <ChatMessage
                message={createMessage()}
                isOwn
                onEdit={vi.fn()}
                onDelete={onDelete}
                onPin={vi.fn()}
                onReply={vi.fn()}
            />
        );

        await userEvent.click(
            screen.getByRole("button", { name: "メッセージを削除" })
        );

        expect(
            screen.getByText("このメッセージを削除しますか？")
        ).toBeInTheDocument();
        expect(onDelete).not.toHaveBeenCalled();

        await userEvent.click(screen.getByRole("button", { name: "削除" }));

        expect(onDelete).toHaveBeenCalledTimes(1);
        expect(onDelete.mock.calls[0]?.[0]).toMatchObject({ id: "message-1" });
    });

    it("dismisses the delete confirmation when cancel is clicked", async () => {
        const onDelete = vi.fn();
        render(
            <ChatMessage
                message={createMessage()}
                isOwn
                onEdit={vi.fn()}
                onDelete={onDelete}
                onPin={vi.fn()}
                onReply={vi.fn()}
            />
        );

        await userEvent.click(
            screen.getByRole("button", { name: "メッセージを削除" })
        );
        await userEvent.click(screen.getByRole("button", { name: "キャンセル" }));

        expect(onDelete).not.toHaveBeenCalled();
        expect(
            screen.queryByText("このメッセージを削除しますか？")
        ).not.toBeInTheDocument();
    });
});
