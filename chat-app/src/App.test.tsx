import { render, screen, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import React from "react";

const dispatchMock = vi.hoisted(() => vi.fn());
const onAuthStateChangedMock = vi.hoisted(() => vi.fn());
const isFirebaseConfiguredMock = vi.hoisted(() => vi.fn(() => true));
const getMissingFirebaseKeysMock = vi.hoisted(() => vi.fn(() => [] as string[]));
const syncUserProfileMock = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const reportErrorMock = vi.hoisted(() => vi.fn());

let user: { uid: string; displayName: string; photoUrl: string | null } | null = null;
let theme: "dark" | "light" = "dark";
let authReady = true;

vi.mock("./app/hooks", () => ({
    useAppDispatch: () => dispatchMock,
    useAppSelector: (sel: (s: unknown) => unknown) =>
        sel({
            user: { user, authReady },
            ui: { theme },
            channel: { channelId: null },
        }),
}));
vi.mock("./firebase", () => ({
    auth: { onAuthStateChanged: onAuthStateChangedMock },
    isFirebaseConfigured: isFirebaseConfiguredMock,
    getMissingFirebaseKeys: getMissingFirebaseKeysMock,
}));
vi.mock("./utils/syncUserProfile", () => ({ syncUserProfile: syncUserProfileMock }));
vi.mock("./utils/reportError", () => ({ reportError: reportErrorMock }));
vi.mock("./features/userSlice", () => ({
    login: (p: unknown) => ({ type: "user/login", payload: p }),
    logout: () => ({ type: "user/logout" }),
}));
vi.mock("./features/channelSlice", () => ({
    setChannelInfo: (p: unknown) => ({ type: "channel/setInfo", payload: p }),
}));
vi.mock("./features/uiSlice", () => ({
    addToast: (p: unknown) => ({ type: "ui/addToast", payload: p }),
}));
vi.mock("./components/chat/Chat", () => ({
    Chat: () => <div data-testid="chat" />,
}));
vi.mock("./components/sidebar/Sidebar", () => ({
    Sidebar: () => <div data-testid="sidebar" />,
}));
vi.mock("./components/login/Login", () => ({
    Login: () => <div data-testid="login-page" />,
}));
vi.mock("./components/pages/NotFoundPage", () => ({
    NotFoundPage: () => <div data-testid="not-found" />,
}));
vi.mock("./components/pages/SettingsPage", () => ({
    SettingsPage: () => <div data-testid="settings" />,
}));
vi.mock("./components/toast/ToastContainer", () => ({
    ToastContainer: () => <div data-testid="toasts" />,
}));
vi.mock("./components/modal/CreateChannelModal", () => ({
    CreateChannelModal: () => <div data-testid="create-modal" />,
}));
vi.mock("./utils/ErrorFallBack", () => ({
    ErrorFallBack: () => <div data-testid="error-fallback" />,
}));

import { App } from "./App";

describe("App", () => {
    beforeEach(() => {
        user = null;
        theme = "dark";
        authReady = true;
        dispatchMock.mockReset();
        onAuthStateChangedMock.mockReset().mockImplementation(() => () => {});
        isFirebaseConfiguredMock.mockReset().mockReturnValue(true);
        getMissingFirebaseKeysMock.mockReset().mockReturnValue([]);
        syncUserProfileMock.mockReset().mockResolvedValue(undefined);
        reportErrorMock.mockReset();
        document.documentElement.removeAttribute("data-theme");
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it("shows the setup guide when Firebase is not configured", () => {
        isFirebaseConfiguredMock.mockReturnValue(false);
        getMissingFirebaseKeysMock.mockReturnValue(["REACT_APP_FIREBASE_API_KEY"]);
        render(
            <MemoryRouter>
                <App />
            </MemoryRouter>
        );
        expect(screen.getByText(/Firebase の設定が必要/)).toBeInTheDocument();
        expect(screen.getByText("REACT_APP_FIREBASE_API_KEY")).toBeInTheDocument();
    });

    it("redirects unauthenticated users to /login when visiting /", () => {
        render(
            <MemoryRouter initialEntries={["/"]}>
                <App />
            </MemoryRouter>
        );
        expect(screen.getByTestId("login-page")).toBeInTheDocument();
    });

    it("renders the ChannelWorkspace for signed-in users on /", () => {
        user = { uid: "u", displayName: "u", photoUrl: null };
        render(
            <MemoryRouter initialEntries={["/"]}>
                <App />
            </MemoryRouter>
        );
        expect(screen.getByTestId("chat")).toBeInTheDocument();
        expect(screen.getByTestId("sidebar")).toBeInTheDocument();
    });

    it("renders NotFoundPage for unknown routes", () => {
        render(
            <MemoryRouter initialEntries={["/totally/unknown"]}>
                <App />
            </MemoryRouter>
        );
        expect(screen.getByTestId("not-found")).toBeInTheDocument();
    });

    it("sets the data-theme attribute from the redux theme", () => {
        theme = "light";
        render(
            <MemoryRouter>
                <App />
            </MemoryRouter>
        );
        expect(document.documentElement.getAttribute("data-theme")).toBe("notebook");
    });

    it("dispatches login only after publicProfile sync resolves (REV-002)", async () => {
        let resolveSync: (() => void) | null = null;
        syncUserProfileMock.mockImplementation(
            () => new Promise<void>((resolve) => { resolveSync = resolve; })
        );
        let authCallback: ((u: unknown) => Promise<void> | void) | null = null;
        onAuthStateChangedMock.mockImplementation((cb) => {
            authCallback = cb;
            return () => {};
        });
        render(
            <MemoryRouter>
                <App />
            </MemoryRouter>
        );

        let pending: Promise<void> | void;
        await act(async () => {
            pending = authCallback?.({
                uid: "u1",
                displayName: "Alice",
                photoURL: "http://x",
            });
        });

        // Sync pending → login must not have been dispatched yet.
        expect(
            dispatchMock.mock.calls.find((c) => c[0].type === "user/login")
        ).toBeUndefined();

        await act(async () => {
            resolveSync?.();
            await pending;
        });

        const loginCall = dispatchMock.mock.calls.find(
            (c) => c[0].type === "user/login"
        );
        expect(loginCall?.[0].payload).toEqual({
            uid: "u1",
            displayName: "Alice",
            photoUrl: "http://x",
        });
        expect(syncUserProfileMock).toHaveBeenCalledWith({
            uid: "u1",
            displayName: "Alice",
            photoUrl: "http://x",
        });
    });

    it("logs out and surfaces a toast when publicProfile sync fails (REV-002)", async () => {
        syncUserProfileMock.mockRejectedValue(new Error("network"));
        let authCallback: ((u: unknown) => Promise<void> | void) | null = null;
        onAuthStateChangedMock.mockImplementation((cb) => {
            authCallback = cb;
            return () => {};
        });
        render(
            <MemoryRouter>
                <App />
            </MemoryRouter>
        );

        await act(async () => {
            await authCallback?.({
                uid: "u1",
                displayName: "Alice",
                photoURL: null,
            });
        });

        expect(
            dispatchMock.mock.calls.find((c) => c[0].type === "user/login")
        ).toBeUndefined();
        expect(
            dispatchMock.mock.calls.find((c) => c[0].type === "user/logout")
        ).toBeTruthy();
        expect(reportErrorMock).toHaveBeenCalled();
        const toast = dispatchMock.mock.calls.find(
            (c) => c[0].type === "ui/addToast"
        );
        expect(toast?.[0].payload.kind).toBe("error");
    });

    it("dispatches logout when Firebase reports no user", () => {
        let authCallback: ((u: unknown) => void) | null = null;
        onAuthStateChangedMock.mockImplementation((cb) => {
            authCallback = cb;
            return () => {};
        });
        render(
            <MemoryRouter>
                <App />
            </MemoryRouter>
        );
        act(() => {
            authCallback?.(null);
        });
        const logoutCall = dispatchMock.mock.calls.find(
            (c) => c[0].type === "user/logout"
        );
        expect(logoutCall).toBeTruthy();
    });
});
