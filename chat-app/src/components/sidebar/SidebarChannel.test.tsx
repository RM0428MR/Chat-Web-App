import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChannelDocument } from "../../Types";

const dispatchMock = vi.hoisted(() => vi.fn());
const navigateMock = vi.hoisted(() => vi.fn());
let currentChannelId: string | null = null;

vi.mock("../../app/hooks", () => ({
    useAppDispatch: () => dispatchMock,
    useAppSelector: (sel: (s: unknown) => unknown) =>
        sel({ channel: { channelId: currentChannelId } }),
}));
vi.mock("react-router-dom", () => ({ useNavigate: () => navigateMock }));
vi.mock("../../features/channelSlice", () => ({
    setChannelInfo: (p: unknown) => ({ type: "channel/setInfo", payload: p }),
}));
vi.mock("@mui/icons-material/Settings", () => ({
    default: () => <span data-testid="settings-icon" />,
}));
vi.mock("../modal/ChannelSettingsModal", () => ({
    default: ({ open, onClose }: { open: boolean; onClose: () => void }) =>
        open ? (
            <div data-testid="settings-modal">
                <button onClick={onClose}>close</button>
            </div>
        ) : null,
}));

import SidebarChannel from "./SidebarChannel";

const makeChannel = (overrides: Partial<ChannelDocument> = {}): ChannelDocument =>
    ({
        id: "c1",
        channelName: "general",
        description: "",
        createdBy: "u",
        members: {},
        archived: false,
        isPublic: true,
        isDM: false,
        createdAt: null,
        lastMessageAt: null,
        ...overrides,
    }) as ChannelDocument;

describe("SidebarChannel", () => {
    beforeEach(() => {
        currentChannelId = null;
        dispatchMock.mockReset();
        navigateMock.mockReset();
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it("dispatches channel selection and navigates on click", async () => {
        render(<SidebarChannel channel={makeChannel()} />);
        await userEvent.click(screen.getByRole("button", { name: /general/ }));
        expect(dispatchMock).toHaveBeenCalledWith({
            type: "channel/setInfo",
            payload: { channelId: "c1" },
        });
        expect(navigateMock).toHaveBeenCalledWith("/channels/c1");
    });

    it("marks the active channel with aria-current", () => {
        currentChannelId = "c1";
        render(<SidebarChannel channel={makeChannel()} />);
        expect(screen.getByRole("button", { name: /general/ })).toHaveAttribute(
            "aria-current",
            "page"
        );
    });

    it("renders @ prefix and label for DM channels, hiding settings button", () => {
        render(
            <SidebarChannel channel={makeChannel({ isDM: true })} isDM label="Alice" />
        );
        expect(screen.getByText("Alice")).toBeInTheDocument();
        expect(screen.getByText("@")).toBeInTheDocument();
        expect(screen.queryByLabelText("チャンネル設定")).not.toBeInTheDocument();
    });

    it("shows an unread indicator when unread and not active", () => {
        render(<SidebarChannel channel={makeChannel()} isUnread />);
        expect(screen.getByText("未読")).toBeInTheDocument();
    });

    it("hides unread indicator when the channel is active", () => {
        currentChannelId = "c1";
        render(<SidebarChannel channel={makeChannel()} isUnread />);
        expect(screen.queryByText("未読")).not.toBeInTheDocument();
    });

    it("opens the settings modal when the gear is clicked", async () => {
        render(<SidebarChannel channel={makeChannel()} />);
        await userEvent.click(screen.getByLabelText("チャンネル設定"));
        expect(screen.getByTestId("settings-modal")).toBeInTheDocument();
    });

    it("runs onBeforeNavigate and onSelect callbacks when provided", async () => {
        const onBeforeNavigate = vi.fn();
        const onSelect = vi.fn();
        render(
            <SidebarChannel
                channel={makeChannel()}
                onBeforeNavigate={onBeforeNavigate}
                onSelect={onSelect}
            />
        );
        await userEvent.click(screen.getByRole("button", { name: /general/ }));
        expect(onBeforeNavigate).toHaveBeenCalled();
        expect(onSelect).toHaveBeenCalled();
    });
});
