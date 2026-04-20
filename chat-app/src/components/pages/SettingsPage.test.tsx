import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const updateProfileMock = vi.hoisted(() => vi.fn());
const signOutMock = vi.hoisted(() => vi.fn());
const syncUserProfileMock = vi.hoisted(() => vi.fn());
const navigateMock = vi.hoisted(() => vi.fn());
const dispatchMock = vi.hoisted(() => vi.fn());
const reportErrorMock = vi.hoisted(() => vi.fn());

let currentUser: { uid: string; displayName: string; photoUrl: string | null } | null = {
    uid: "me",
    displayName: "Initial",
    photoUrl: null,
};
let authCurrentUser: unknown = { uid: "me" };

vi.mock("firebase/auth", () => ({ updateProfile: updateProfileMock }));
vi.mock("../../firebase", () => ({
    auth: {
        get currentUser() {
            return authCurrentUser;
        },
        signOut: signOutMock,
    },
}));
vi.mock("../../utils/syncUserProfile", () => ({ syncUserProfile: syncUserProfileMock }));
vi.mock("../../utils/reportError", () => ({ reportError: reportErrorMock }));
vi.mock("react-router-dom", () => ({ useNavigate: () => navigateMock }));
vi.mock("../../app/hooks", () => ({
    useAppDispatch: () => dispatchMock,
    useAppSelector: (sel: (s: unknown) => unknown) =>
        sel({ user: { user: currentUser }, ui: { theme: "dark" } }),
}));
vi.mock("../../features/userSlice", () => ({
    login: (p: unknown) => ({ type: "user/login", payload: p }),
}));
vi.mock("../../features/uiSlice", () => ({
    setTheme: (t: string) => ({ type: "ui/setTheme", payload: t }),
    addToast: (t: unknown) => ({ type: "ui/addToast", payload: t }),
}));
vi.mock("@mui/icons-material/ArrowBack", () => ({
    default: () => <span data-testid="back-icon" />,
}));

import { SettingsPage } from "./SettingsPage";

describe("SettingsPage", () => {
    beforeEach(() => {
        currentUser = { uid: "me", displayName: "Initial", photoUrl: null };
        authCurrentUser = { uid: "me" };
        updateProfileMock.mockReset().mockResolvedValue(undefined);
        signOutMock.mockReset().mockResolvedValue(undefined);
        syncUserProfileMock.mockReset().mockResolvedValue(undefined);
        navigateMock.mockReset();
        dispatchMock.mockReset();
        reportErrorMock.mockReset();
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it("saves display name, syncs profile and updates Redux", async () => {
        render(<SettingsPage />);
        const input = screen.getByLabelText("表示名") as HTMLInputElement;
        await userEvent.clear(input);
        await userEvent.type(input, "Updated");
        await userEvent.click(screen.getByRole("button", { name: "保存" }));

        await waitFor(() => expect(updateProfileMock).toHaveBeenCalled());
        expect(updateProfileMock.mock.calls[0][1]).toEqual({ displayName: "Updated" });
        expect(syncUserProfileMock).toHaveBeenCalledWith({
            uid: "me",
            displayName: "Updated",
            photoUrl: null,
        });
        const loginAction = dispatchMock.mock.calls.find((c) => c[0].type === "user/login");
        expect(loginAction?.[0].payload).toEqual({
            uid: "me",
            displayName: "Updated",
            photoUrl: null,
        });
    });

    it("does not save when trimmed name is empty", async () => {
        render(<SettingsPage />);
        const input = screen.getByLabelText("表示名") as HTMLInputElement;
        await userEvent.clear(input);
        await userEvent.type(input, "   ");
        // submit through the form to bypass the disabled button check
        fireEvent.submit(input.closest("form")!);

        expect(updateProfileMock).not.toHaveBeenCalled();
    });

    it("toasts a failure when updateProfile rejects", async () => {
        updateProfileMock.mockRejectedValueOnce(new Error("nope"));
        render(<SettingsPage />);
        await userEvent.click(screen.getByRole("button", { name: "保存" }));

        await waitFor(() => expect(reportErrorMock).toHaveBeenCalled());
        const errToast = dispatchMock.mock.calls.find(
            (c) => c[0].type === "ui/addToast" && c[0].payload?.kind === "error"
        );
        expect(errToast).toBeTruthy();
    });

    it("sign out calls signOut and navigates to /login", async () => {
        render(<SettingsPage />);
        await userEvent.click(screen.getByRole("button", { name: "ログアウト" }));
        await waitFor(() => expect(signOutMock).toHaveBeenCalled());
        expect(navigateMock).toHaveBeenCalledWith("/login");
    });

    it("shows an error toast when signOut rejects", async () => {
        signOutMock.mockRejectedValueOnce(new Error("no net"));
        render(<SettingsPage />);
        await userEvent.click(screen.getByRole("button", { name: "ログアウト" }));
        await waitFor(() => expect(reportErrorMock).toHaveBeenCalled());
        expect(navigateMock).not.toHaveBeenCalled();
    });

    it("back button navigates -1", async () => {
        render(<SettingsPage />);
        await userEvent.click(screen.getByLabelText("戻る"));
        expect(navigateMock).toHaveBeenCalledWith(-1);
    });

    it("theme select dispatches setTheme", async () => {
        render(<SettingsPage />);
        const select = screen.getByLabelText("テーマ") as HTMLSelectElement;
        await userEvent.selectOptions(select, "light");
        const action = dispatchMock.mock.calls.find((c) => c[0].type === "ui/setTheme");
        expect(action?.[0].payload).toBe("light");
    });
});
