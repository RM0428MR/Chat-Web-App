import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ChatHeader from "./ChatHeader";

const dispatchMock = vi.fn();

vi.mock("../../app/hooks", () => ({
    useAppDispatch: () => dispatchMock,
}));

vi.mock("../../features/uiSlice", () => ({
    toggleSidebar: () => ({ type: "ui/toggleSidebar" }),
}));

describe("ChatHeader", () => {
    it("shows that search applies to loaded messages and limits input length", () => {
        render(
            <ChatHeader
                channelName="general"
                searchQuery=""
                onSearchChange={() => {}}
            />
        );

        const searchInput = screen.getByLabelText("読み込み済みメッセージを検索");
        expect(searchInput).toHaveAttribute("maxLength", "100");
        expect(searchInput).toHaveAttribute("placeholder", "読み込み済みメッセージを検索");
        expect(
            screen.getByText("現在読み込まれているメッセージのみを検索します。")
        ).toBeInTheDocument();
    });
});
