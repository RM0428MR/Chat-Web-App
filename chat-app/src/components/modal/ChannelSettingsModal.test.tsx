import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChannelDocument } from "../../Types";

const updateDocMock = vi.hoisted(() => vi.fn());
const deleteDocMock = vi.hoisted(() => vi.fn());
const docMock = vi.hoisted(() => vi.fn((_db, col, id) => ({ __col: col, __id: id })));
const navigateMock = vi.hoisted(() => vi.fn());
const dispatchMock = vi.hoisted(() => vi.fn());
const reportErrorMock = vi.hoisted(() => vi.fn());
const humanizeMock = vi.hoisted(() => vi.fn(() => "失敗しました"));

let currentUser: { uid: string } | null = { uid: "owner" };

vi.mock("firebase/firestore", () => ({
    updateDoc: updateDocMock,
    deleteDoc: deleteDocMock,
    doc: docMock,
}));
vi.mock("../../firebase", () => ({ db: {} }));
vi.mock("react-router-dom", () => ({ useNavigate: () => navigateMock }));
vi.mock("../../app/hooks", () => ({
    useAppDispatch: () => dispatchMock,
    useAppSelector: (sel: (s: unknown) => unknown) => sel({ user: { user: currentUser } }),
}));
vi.mock("../../features/uiSlice", () => ({
    addToast: (p: unknown) => ({ type: "ui/addToast", payload: p }),
}));
vi.mock("../../features/channelSlice", () => ({
    setChannelInfo: (p: unknown) => ({ type: "channel/setInfo", payload: p }),
}));
vi.mock("../../utils/reportError", () => ({
    reportError: reportErrorMock,
    humanizeFirebaseError: humanizeMock,
}));
vi.mock("./Modal", () => ({
    Modal: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
        open ? <div data-testid="modal">{children}</div> : null,
}));

import { ChannelSettingsModal } from "./ChannelSettingsModal";

const makeChannel = (overrides: Partial<ChannelDocument> = {}): ChannelDocument =>
    ({
        id: "c1",
        channelName: "general",
        description: "greetings",
        createdBy: "owner",
        members: { owner: true },
        archived: false,
        isPublic: true,
        isDM: false,
        createdAt: null,
        lastMessageAt: null,
        ...overrides,
    }) as ChannelDocument;

describe("ChannelSettingsModal", () => {
    beforeEach(() => {
        currentUser = { uid: "owner" };
        updateDocMock.mockReset().mockResolvedValue(undefined);
        deleteDocMock.mockReset().mockResolvedValue(undefined);
        navigateMock.mockReset();
        dispatchMock.mockReset();
        reportErrorMock.mockReset();
        humanizeMock.mockReset().mockReturnValue("失敗しました");
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it("saves edits and closes the modal", async () => {
        const onClose = vi.fn();
        render(<ChannelSettingsModal open={true} onClose={onClose} channel={makeChannel()} />);

        const name = screen.getByLabelText("チャンネル名") as HTMLInputElement;
        await userEvent.clear(name);
        await userEvent.type(name, "updated");
        await userEvent.click(screen.getByRole("button", { name: "保存" }));

        await waitFor(() => expect(updateDocMock).toHaveBeenCalled());
        expect(updateDocMock.mock.calls[0][1]).toEqual({
            channelName: "updated",
            description: "greetings",
        });
        expect(onClose).toHaveBeenCalled();
    });

    it("rejects empty channel name with an inline error", async () => {
        render(
            <ChannelSettingsModal open={true} onClose={vi.fn()} channel={makeChannel()} />
        );
        const name = screen.getByLabelText("チャンネル名") as HTMLInputElement;
        await userEvent.clear(name);
        await userEvent.click(screen.getByRole("button", { name: "保存" }));

        expect(updateDocMock).not.toHaveBeenCalled();
        expect(screen.getByText(/チャンネル名を入力/)).toBeInTheDocument();
    });

    it("surfaces humanized firebase errors on save failure", async () => {
        updateDocMock.mockRejectedValueOnce(new Error("denied"));
        humanizeMock.mockReturnValueOnce("権限がありません");
        render(
            <ChannelSettingsModal open={true} onClose={vi.fn()} channel={makeChannel()} />
        );
        await userEvent.click(screen.getByRole("button", { name: "保存" }));

        await waitFor(() =>
            expect(screen.getByText("権限がありません")).toBeInTheDocument()
        );
        expect(reportErrorMock).toHaveBeenCalled();
    });

    it("hides the delete button for non-owners", () => {
        currentUser = { uid: "stranger" };
        render(
            <ChannelSettingsModal open={true} onClose={vi.fn()} channel={makeChannel()} />
        );
        expect(screen.queryByLabelText("チャンネルを削除")).not.toBeInTheDocument();
    });

    it("renders non-owners in read-only mode with an explanatory notice", () => {
        currentUser = { uid: "stranger" };
        render(
            <ChannelSettingsModal open={true} onClose={vi.fn()} channel={makeChannel()} />
        );

        expect(
            screen.getByTestId("channel-settings-readonly-notice")
        ).toHaveTextContent(/編集・削除はできません/);

        const name = screen.getByLabelText("チャンネル名") as HTMLInputElement;
        const description = screen.getByLabelText("説明") as HTMLTextAreaElement;
        expect(name).toBeDisabled();
        expect(name).toHaveAttribute("readOnly");
        expect(description).toBeDisabled();
        expect(description).toHaveAttribute("readOnly");

        // 保存ボタンは表示されず、閉じるボタンだけが残る。
        expect(screen.queryByRole("button", { name: "保存" })).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "閉じる" })).toBeInTheDocument();
    });

    it("does not render the read-only notice for the owner", () => {
        render(
            <ChannelSettingsModal open={true} onClose={vi.fn()} channel={makeChannel()} />
        );
        expect(
            screen.queryByTestId("channel-settings-readonly-notice")
        ).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "保存" })).toBeInTheDocument();
    });

    it("deletes the channel after confirm, clears active channel and navigates home", async () => {
        const onClose = vi.fn();
        render(
            <ChannelSettingsModal open={true} onClose={onClose} channel={makeChannel()} />
        );
        await userEvent.click(screen.getByLabelText("チャンネルを削除"));
        await userEvent.click(screen.getByRole("button", { name: "削除する" }));

        await waitFor(() => expect(deleteDocMock).toHaveBeenCalled());
        expect(
            dispatchMock.mock.calls.some(
                (c) => c[0].type === "channel/setInfo" && c[0].payload.channelId === null
            )
        ).toBe(true);
        expect(onClose).toHaveBeenCalled();
        expect(navigateMock).toHaveBeenCalledWith("/");
    });

    it("does nothing when the user cancels the delete confirm", async () => {
        render(
            <ChannelSettingsModal open={true} onClose={vi.fn()} channel={makeChannel()} />
        );
        await userEvent.click(screen.getByLabelText("チャンネルを削除"));
        // 確認モーダル内のキャンセルボタンを押す
        const cancelButtons = screen.getAllByRole("button", { name: "キャンセル" });
        await userEvent.click(cancelButtons[cancelButtons.length - 1]);
        expect(deleteDocMock).not.toHaveBeenCalled();
    });
});
