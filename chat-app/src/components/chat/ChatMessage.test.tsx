import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { ChatMessage } from "./ChatMessage";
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

vi.mock("./ReactionPicker", () => ({
    ReactionPicker: () => <div data-testid="reaction-picker" />,
}));

vi.mock("./ReactionBar", () => ({
    ReactionBar: () => <div data-testid="reaction-bar" />,
}));

vi.mock("../../firebase", () => ({
    storage: {},
}));

vi.mock("firebase/storage", () => ({
    ref: vi.fn(),
    getBlob: vi.fn(),
}));

// useTextFilePreview (indirectly used by ChatMessage) が useAppDispatch を
// 通じて Redux store を要求するようになったので、Provider を追加する代わりに
// Redux フック呼び出しをここでモックする。この test suite の関心は表示と
// 編集/削除ダイアログの挙動で、dispatch の発火検証はここでは不要。
vi.mock("../../app/hooks", () => ({
    useAppDispatch: () => vi.fn(),
    useAppSelector: (selector: (s: unknown) => unknown) => selector({}),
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

type RenderOverrides = {
    message?: MessageDocument;
    isOwn?: boolean;
    onEdit?: (message: MessageDocument, newText: string) => void;
    onDelete?: (message: MessageDocument) => void;
    onPin?: (messageId: string, pinned: boolean) => void;
    onReply?: (message: MessageDocument) => void;
    onToggleReaction?: (messageId: string, emoji: string, hasReacted: boolean) => void;
};

const renderChatMessage = (opts: RenderOverrides = {}) =>
    render(
        <ChatMessage
            message={opts.message ?? createMessage()}
            isOwn={opts.isOwn ?? false}
            currentUserId="user-1"
            onToggleReaction={opts.onToggleReaction ?? vi.fn()}
            onEdit={opts.onEdit ?? vi.fn()}
            onDelete={opts.onDelete ?? vi.fn()}
            onPin={opts.onPin ?? vi.fn()}
            onReply={opts.onReply ?? vi.fn()}
        />,
    );

describe("ChatMessage", () => {
    it("hides deleted messages instead of rendering a placeholder", () => {
        const { container } = renderChatMessage({
            message: createMessage({ deleted: true }),
            isOwn: true,
        });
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

        renderChatMessage({ message, isOwn: true, onReply });

        expect(screen.getByLabelText("返信元メッセージ")).toBeInTheDocument();
        expect(screen.getByText("Hanako")).toBeInTheDocument();
        expect(screen.getByText("original message")).toBeInTheDocument();

        await userEvent.click(
            screen.getByRole("button", { name: "メッセージに返信" })
        );

        expect(onReply).toHaveBeenCalledWith(message);
    });

    it("shows a deleted placeholder when the replied-to message was removed", () => {
        renderChatMessage({
            message: createMessage({
                replyTo: {
                    id: "message-0",
                    text: "",
                    authorDisplayName: "Hanako",
                    deleted: true,
                },
            }),
        });

        expect(screen.getByText("このメッセージは削除されました")).toBeInTheDocument();
    });

    it("highlights mentions without swallowing trailing punctuation", () => {
        const { container } = renderChatMessage({
            message: createMessage({ text: "こんにちは @hanako. よろしく" }),
        });

        const mention = screen.getByText("@hanako");
        expect(mention).toHaveClass("mention");
        expect(container).toHaveTextContent("こんにちは @hanako. よろしく");
        expect(screen.queryByText("@hanako.")).not.toBeInTheDocument();
    });

    it("renders image attachments and disables actions when the URL is not https", () => {
        renderChatMessage({
            message: createMessage({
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
            }),
        });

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
        renderChatMessage({
            message: createMessage({
                attachments: [
                    {
                        url: "https://cdn.example.com/spoiler.png",
                        name: "spoiler.png",
                        type: "image/png",
                        size: 512,
                        spoiler: true,
                    },
                ],
            }),
        });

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
        renderChatMessage({
            message: createMessage({
                attachments: [
                    {
                        url: "https://cdn.example.com/doc.pdf",
                        name: "doc.pdf",
                        type: "application/pdf",
                        size: 2048,
                    },
                ],
            }),
        });

        expect(screen.getByText("doc.pdf")).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "doc.pdf をダウンロード" })
        ).toBeEnabled();
    });

    it("requires confirmation before invoking onDelete", async () => {
        const onDelete = vi.fn();
        renderChatMessage({ isOwn: true, onDelete });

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
        renderChatMessage({ isOwn: true, onDelete });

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
