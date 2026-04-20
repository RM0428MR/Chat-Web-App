import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChatHeader } from "./ChatHeader";

vi.mock("./PinnedMessages", () => ({
    PinnedMessages: () => <div data-testid="pinned-messages" />,
}));

vi.mock("./MemberList", () => ({
    MemberList: () => <div data-testid="member-list" />,
}));

describe("ChatHeader", () => {
    it("shows that search applies to loaded messages and limits input length", () => {
        render(
            <ChatHeader
                channelName="general"
                isDirectMessage={false}
                channelId="ch1"
                memberMap={undefined}
                channelIsPublic={true}
                searchQuery=""
                onSearchChange={() => {}}
                pinnedMessages={[]}
                pinnedMessagesLoading={false}
                showPinnedMessages={false}
                onTogglePinnedMessages={() => {}}
                onUnpinMessage={() => {}}
                onNavigateToMessage={() => {}}
                showMemberList={false}
                onToggleMemberList={() => {}}
                showBackButton={false}
                onBack={() => {}}
            />
        );

        const searchInput = screen.getByLabelText("読み込み済みメッセージを検索");
        expect(searchInput).toHaveAttribute("maxLength", "100");
        expect(searchInput).toHaveAttribute("placeholder", "読み込み済みメッセージを検索");
        expect(
            screen.getByText("現在読み込まれているメッセージのみを検索します。")
        ).toBeInTheDocument();
    });

    it("renders a mobile back button when requested", async () => {
        const onBack = vi.fn();

        render(
            <ChatHeader
                channelName="general"
                isDirectMessage={false}
                channelId="ch1"
                memberMap={undefined}
                channelIsPublic={true}
                searchQuery=""
                onSearchChange={() => {}}
                pinnedMessages={[]}
                pinnedMessagesLoading={false}
                showPinnedMessages={false}
                onTogglePinnedMessages={() => {}}
                onUnpinMessage={() => {}}
                onNavigateToMessage={() => {}}
                showMemberList={false}
                onToggleMemberList={() => {}}
                showBackButton={true}
                onBack={onBack}
            />
        );

        await userEvent.click(screen.getByRole("button", { name: "チャンネル一覧へ戻る" }));

        expect(onBack).toHaveBeenCalledTimes(1);
    });
});
