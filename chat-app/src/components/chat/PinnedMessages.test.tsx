import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PinnedMessages } from "./PinnedMessages";
import type { MessageDocument } from "../../Types";

const makeMessage = (overrides: Partial<MessageDocument> = {}): MessageDocument =>
    ({
        id: "m1",
        text: "hello",
        author: { uid: "u1", displayName: "Alice", photoUrl: null },
        mentioned: [],
        edited: false,
        deleted: false,
        pinned: true,
        pinnedAt: null,
        createdAt: null,
        updatedAt: null,
        ...overrides,
    }) as MessageDocument;

describe("PinnedMessages", () => {
    beforeEach(() => {
        vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback): number => {
            cb(0);
            return 1;
        });
        vi.stubGlobal("cancelAnimationFrame", () => {});
    });

    it("shows a loading placeholder while loading", () => {
        render(
            <PinnedMessages
                pinnedMessages={[]}
                loading
                onUnpin={vi.fn()}
                onClose={vi.fn()}
                onNavigate={vi.fn()}
            />
        );
        expect(screen.getByText("読み込み中...")).toBeInTheDocument();
    });

    it("shows the empty state when not loading and list is empty", () => {
        render(
            <PinnedMessages
                pinnedMessages={[]}
                loading={false}
                onUnpin={vi.fn()}
                onClose={vi.fn()}
                onNavigate={vi.fn()}
            />
        );
        expect(
            screen.getByText("ピン留めされたメッセージはありません")
        ).toBeInTheDocument();
    });

    it("renders each message with author, text and navigate + unpin buttons", () => {
        render(
            <PinnedMessages
                pinnedMessages={[makeMessage({ id: "m1", text: "first" })]}
                loading={false}
                onUnpin={vi.fn()}
                onClose={vi.fn()}
                onNavigate={vi.fn()}
            />
        );
        expect(screen.getByText("first")).toBeInTheDocument();
        expect(screen.getByText("Alice")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "ピン留めを解除" })).toBeInTheDocument();
    });

    it("calls onClose then onNavigate (via rAF) when navigate button is clicked", async () => {
        const onClose = vi.fn();
        const onNavigate = vi.fn();
        render(
            <PinnedMessages
                pinnedMessages={[makeMessage({ id: "m1", text: "msg" })]}
                loading={false}
                onUnpin={vi.fn()}
                onClose={onClose}
                onNavigate={onNavigate}
            />
        );

        await userEvent.click(screen.getByRole("button", { name: /メッセージに移動/ }));
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(onNavigate).toHaveBeenCalledWith("m1");
    });

    it("truncates long text in the aria-label via graphemes", () => {
        const longText = "あ".repeat(60);
        render(
            <PinnedMessages
                pinnedMessages={[makeMessage({ id: "m1", text: longText })]}
                loading={false}
                onUnpin={vi.fn()}
                onClose={vi.fn()}
                onNavigate={vi.fn()}
            />
        );
        const nav = screen.getByRole("button", { name: /メッセージに移動/ });
        const label = nav.getAttribute("aria-label") ?? "";
        // 50 graphemes are kept, the remaining 10 chars are dropped.
        expect(label).toContain("あ".repeat(50));
        expect(label).not.toContain("あ".repeat(51));
    });

    it("invokes onUnpin with the message id when unpin is clicked", async () => {
        const onUnpin = vi.fn();
        render(
            <PinnedMessages
                pinnedMessages={[makeMessage({ id: "m99" })]}
                loading={false}
                onUnpin={onUnpin}
                onClose={vi.fn()}
                onNavigate={vi.fn()}
            />
        );
        await userEvent.click(screen.getByRole("button", { name: "ピン留めを解除" }));
        expect(onUnpin).toHaveBeenCalledWith("m99");
    });

    it("fires onClose when the close button is clicked", async () => {
        const onClose = vi.fn();
        render(
            <PinnedMessages
                pinnedMessages={[]}
                loading={false}
                onUnpin={vi.fn()}
                onClose={onClose}
                onNavigate={vi.fn()}
            />
        );
        await userEvent.click(screen.getByRole("button", { name: "パネルを閉じる" }));
        expect(onClose).toHaveBeenCalled();
    });
});
