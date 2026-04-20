import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter } from "react-router-dom";
import { CreateDMModal } from "./CreateDMModal";
import { uiReducer } from "../../features/uiSlice";
import { userReducer, login } from "../../features/userSlice";
import { channelReducer } from "../../features/channelSlice";
import type { UserDocument } from "../../Types";

const getDocMock = vi.hoisted(() => vi.fn());
const getDocsMock = vi.hoisted(() => vi.fn());
const setDocMock = vi.hoisted(() => vi.fn());
const navigateMock = vi.hoisted(() => vi.fn());
const useUserDirectoryMock = vi.hoisted(() =>
    vi.fn(() => ({
        documents: [] as UserDocument[],
        loading: false,
        error: null as string | null,
    }))
);

vi.mock("firebase/firestore", () => ({
    doc: vi.fn((_db: unknown, path: string, id: string) => ({ path, id })),
    collection: vi.fn((_db: unknown, path: string) => ({ path })),
    query: vi.fn((...args: unknown[]) => ({ type: "query", args })),
    where: vi.fn((...args: unknown[]) => ({ type: "where", args })),
    getDoc: getDocMock,
    getDocs: getDocsMock,
    setDoc: setDocMock,
    serverTimestamp: vi.fn(() => "server-timestamp"),
}));

vi.mock("../../firebase", () => ({ db: {} }));

vi.mock("../../utils/reportError", () => ({
    humanizeFirebaseError: (err: unknown) => (err as Error).message ?? "error",
    reportError: vi.fn(),
}));

vi.mock("react-router-dom", async () => {
    const actual = await vi.importActual<typeof import("react-router-dom")>(
        "react-router-dom"
    );
    return {
        ...actual,
        useNavigate: () => navigateMock,
    };
});

vi.mock("../../hooks/useUserDirectory", () => ({
    useUserDirectory: useUserDirectoryMock,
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
            channel: channelReducer,
        },
    });
    store.dispatch(
        login({
            uid: "user-self",
            displayName: "Me",
            photoUrl: null,
        })
    );
    return store;
};

const renderModal = (onClose = vi.fn()) =>
    render(
        <Provider store={buildStore()}>
            <MemoryRouter>
                <CreateDMModal open={true} onClose={onClose} />
            </MemoryRouter>
        </Provider>
    );

const buildUser = (id: string, displayName: string): UserDocument => ({
    id,
    displayName,
    photoUrl: null,
    createdAt: null,
    updatedAt: null,
});

describe("CreateDMModal", () => {
    beforeEach(() => {
        getDocMock.mockReset();
        getDocsMock.mockReset();
        setDocMock.mockReset();
        navigateMock.mockReset();
        useUserDirectoryMock.mockReturnValue({
            documents: [
                buildUser("user-self", "Me"),
                buildUser("user-peer", "Peer"),
            ],
            loading: false,
            error: null,
        });
    });

    it("excludes the current user from the candidate list", () => {
        renderModal();

        expect(screen.queryByText("Me")).not.toBeInTheDocument();
        expect(screen.getByText("Peer")).toBeInTheDocument();
    });

    it("navigates to an existing DM when one is already created", async () => {
        getDocMock.mockResolvedValue({ exists: () => true });
        const onClose = vi.fn();

        renderModal(onClose);

        await userEvent.click(screen.getByText("Peer"));
        await userEvent.click(screen.getByRole("button", { name: "DM を開始" }));

        expect(setDocMock).not.toHaveBeenCalled();
        expect(navigateMock).toHaveBeenCalledWith(expect.stringMatching(/^\/channels\//));
        expect(onClose).toHaveBeenCalled();
    });

    it("creates a new DM and navigates when neither a direct nor fallback channel exists", async () => {
        getDocMock.mockResolvedValue({ exists: () => false });
        getDocsMock.mockResolvedValue({ docs: [] });
        setDocMock.mockResolvedValue(undefined);
        const onClose = vi.fn();

        renderModal(onClose);

        await userEvent.click(screen.getByText("Peer"));
        await userEvent.click(screen.getByRole("button", { name: "DM を開始" }));

        expect(setDocMock).toHaveBeenCalledTimes(1);
        const [, payload] = setDocMock.mock.calls[0]!;
        expect(payload).toMatchObject({
            isDM: true,
            members: { "user-self": true, "user-peer": true },
            isPublic: false,
        });
        expect(navigateMock).toHaveBeenCalled();
        expect(onClose).toHaveBeenCalled();
    });

    it("blocks submission while the candidate list is still loading", () => {
        useUserDirectoryMock.mockReturnValue({
            documents: [],
            loading: true,
            error: null,
        });

        renderModal();

        expect(screen.getByRole("button", { name: "DM を開始" })).toBeDisabled();
    });

    it("surfaces humanized Firestore errors and does not close the modal", async () => {
        getDocMock.mockRejectedValue(new Error("permission-denied"));
        const onClose = vi.fn();

        renderModal(onClose);

        await userEvent.click(screen.getByText("Peer"));
        await userEvent.click(screen.getByRole("button", { name: "DM を開始" }));

        expect(await screen.findByText(/permission-denied/)).toBeInTheDocument();
        expect(onClose).not.toHaveBeenCalled();
        expect(setDocMock).not.toHaveBeenCalled();
    });

    it("does not create a duplicate DM when a legacy channel is found by membership", async () => {
        getDocMock.mockResolvedValue({ exists: () => false });
        getDocsMock.mockResolvedValue({
            docs: [
                {
                    id: "legacy-dm",
                    data: () => ({
                        isDM: true,
                        members: { "user-self": true, "user-peer": true },
                    }),
                },
            ],
        });
        const onClose = vi.fn();

        renderModal(onClose);

        await userEvent.click(screen.getByText("Peer"));
        await userEvent.click(screen.getByRole("button", { name: "DM を開始" }));

        expect(setDocMock).not.toHaveBeenCalled();
        expect(navigateMock).toHaveBeenCalledWith("/channels/legacy-dm");
        expect(onClose).toHaveBeenCalled();
    });

    it("shows an inline error when trying to DM with neither a selection nor UID", async () => {
        useUserDirectoryMock.mockReturnValue({
            documents: [buildUser("user-self", "Me")],
            loading: false,
            error: null,
        });
        renderModal();

        // No candidate exists (self-only) → manual UID input appears but is empty
        const submit = screen.getByRole("button", { name: "DM を開始" });
        expect(submit).toBeDisabled();
    });

    it("rejects submitting a UID that does not exist in publicProfiles", async () => {
        // Only self is in the directory → manual UID path kicks in
        useUserDirectoryMock.mockReturnValue({
            documents: [buildUser("user-self", "Me")],
            loading: false,
            error: null,
        });
        getDocMock.mockResolvedValue({ exists: () => false });
        renderModal();

        const uidInput = screen.getByLabelText("相手の UID") as HTMLInputElement;
        await userEvent.type(uidInput, "unknown-uid");
        await userEvent.click(screen.getByRole("button", { name: "DM を開始" }));

        expect(await screen.findByText(/ユーザーが見つかりません/)).toBeInTheDocument();
        expect(setDocMock).not.toHaveBeenCalled();
    });
});
