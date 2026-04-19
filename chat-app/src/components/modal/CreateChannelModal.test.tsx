import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { CreateChannelModal } from "./CreateChannelModal";
import { uiReducer, setCreateChannelModalOpen } from "../../features/uiSlice";
import { userReducer, login } from "../../features/userSlice";

const addDocMock = vi.hoisted(() => vi.fn());
const collectionMock = vi.hoisted(() =>
    vi.fn((_db: unknown, path: string) => ({ path }))
);

vi.mock("firebase/firestore", () => ({
    addDoc: addDocMock,
    collection: collectionMock,
    serverTimestamp: vi.fn(() => "server-timestamp"),
}));

vi.mock("../../firebase", () => ({ db: {} }));

vi.mock("../../utils/reportError", () => ({
    humanizeFirebaseError: (err: unknown) => (err as Error).message ?? "error",
    reportError: vi.fn(),
}));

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

const buildStore = () => {
    const store = configureStore({
        reducer: {
            ui: uiReducer,
            user: userReducer,
        },
    });
    store.dispatch(
        login({
            uid: "user-1",
            displayName: "Test User",
            photoUrl: null,
        })
    );
    store.dispatch(setCreateChannelModalOpen(true));
    return store;
};

const renderModal = () =>
    render(
        <Provider store={buildStore()}>
            <CreateChannelModal />
        </Provider>
    );

describe("CreateChannelModal", () => {
    beforeEach(() => {
        addDocMock.mockReset();
    });

    it("refuses to submit when the channel name is blank", async () => {
        renderModal();
        const submit = screen.getByRole("button", { name: "作成" });
        expect(submit).toBeDisabled();
        expect(addDocMock).not.toHaveBeenCalled();
    });

    it("creates a public channel with the owner in the members map on submit", async () => {
        addDocMock.mockResolvedValue({ id: "new-channel" });
        renderModal();

        await userEvent.type(screen.getByLabelText("チャンネル名"), "雑談");
        await userEvent.type(screen.getByLabelText("説明（任意）"), "気軽な話題");
        await userEvent.click(screen.getByRole("button", { name: "作成" }));

        expect(addDocMock).toHaveBeenCalledTimes(1);
        const [, payload] = addDocMock.mock.calls[0]!;
        expect(payload).toMatchObject({
            channelName: "雑談",
            description: "気軽な話題",
            createdBy: "user-1",
            members: { "user-1": true },
            archived: false,
            isPublic: true,
            isDM: false,
        });
    });

    it("surfaces a friendly error when Firestore rejects the write", async () => {
        addDocMock.mockRejectedValue(new Error("permission-denied"));
        renderModal();

        await userEvent.type(screen.getByLabelText("チャンネル名"), "雑談");
        await userEvent.click(screen.getByRole("button", { name: "作成" }));

        expect(await screen.findByText("permission-denied")).toBeInTheDocument();
    });
});
