import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { userReducer, login } from "../../features/userSlice";
import { channelReducer } from "../../features/channelSlice";
import { uiReducer } from "../../features/uiSlice";
import type { ChannelDocument, UserDocument } from "../../Types";

const channels: ChannelDocument[] = [];
const users: UserDocument[] = [];

vi.mock("../../hooks/useChannels", () => ({
    useChannels: () => ({ documents: channels, loading: false, error: null }),
}));

vi.mock("../../hooks/useUserDirectory", () => ({
    useUserDirectory: () => ({ documents: users, loading: false, error: null }),
}));

vi.mock("../../hooks/useUnreadChannels", () => ({
    useUnreadChannels: () => new Set<string>(),
}));

vi.mock("../../hooks/useMarkAsRead", () => ({
    useMarkAsRead: () => vi.fn(),
}));

vi.mock("../modal/CreateDMModal", () => ({
    CreateDMModal: () => null,
}));

vi.mock("../../firebase", () => ({
    auth: { signOut: vi.fn() },
}));

const buildStore = () => {
    const store = configureStore({
        reducer: {
            user: userReducer,
            channel: channelReducer,
            ui: uiReducer,
        },
    });
    store.dispatch(
        login({
            uid: "user-1",
            displayName: "Test User",
            photoUrl: null,
        })
    );
    return store;
};

const renderSidebar = () =>
    render(
        <Provider store={buildStore()}>
            <MemoryRouter>
                <Sidebar />
            </MemoryRouter>
        </Provider>
    );

const buildChannel = (overrides: Partial<ChannelDocument>): ChannelDocument => ({
    id: overrides.id ?? "c",
    channelName: overrides.channelName ?? "",
    description: "",
    createdBy: "owner",
    members: { "user-1": true, ...overrides.members },
    archived: false,
    isPublic: true,
    isDM: false,
    createdAt: null,
    lastMessageAt: null,
    ...overrides,
});

const buildUser = (id: string, displayName: string): UserDocument => ({
    id,
    displayName,
    photoUrl: null,
    createdAt: null,
    updatedAt: null,
});

describe("Sidebar", () => {
    beforeEach(() => {
        channels.length = 0;
        users.length = 0;
    });

    it("shows empty placeholders when there are no channels or DMs", () => {
        renderSidebar();
        expect(screen.getByText("チャンネルがありません")).toBeInTheDocument();
        expect(screen.getByText("DM はありません")).toBeInTheDocument();
    });

    it("does not render decorative arrow icons in the sidebar top or section headers", () => {
        const { container } = renderSidebar();

        // Arrow 類の装飾は削除済み。ブランド列とセクション見出しに SVG が
        // 生えていないことを確認する (追加ボタンはヘッダーの外なので
        // .sidebarHeader に限定して検証する)。
        const brandRow = container.querySelector(".sidebarTop");
        expect(brandRow?.querySelector("svg")).toBeNull();

        for (const header of container.querySelectorAll(".sidebarHeader")) {
            expect(header.querySelector("svg")).toBeNull();
        }
    });

    it("renders public channels and the peer display name for DMs", () => {
        channels.push(
            buildChannel({ id: "c1", channelName: "general" }),
            buildChannel({
                id: "dm:user-1__user-2",
                channelName: "DM: ベータ",
                isDM: true,
                isPublic: false,
                members: { "user-1": true, "user-2": true },
            })
        );
        users.push(buildUser("user-2", "Beta latest"));

        renderSidebar();

        expect(screen.getByText("general")).toBeInTheDocument();
        expect(screen.getByText("Beta latest")).toBeInTheDocument();
    });
});
