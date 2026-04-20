import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
    getRedirectResult,
    signInWithPopup,
    signInWithRedirect,
} from "firebase/auth";
import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";
import { Login } from "./Login";

vi.mock("firebase/auth", () => ({
    browserPopupRedirectResolver: {},
    signInWithPopup: vi.fn(),
    signInWithRedirect: vi.fn(),
    getRedirectResult: vi.fn(),
}));

vi.mock("../../firebase", () => ({
    auth: {},
    provider: {},
}));

vi.mock("@mui/material", () => ({
    Button: ({
        children,
        ...props
    }: React.PropsWithChildren<React.ButtonHTMLAttributes<HTMLButtonElement>>) => (
        <button type="button" {...props}>
            {children}
        </button>
    ),
}));

describe("Login", () => {
    const mockedSignInWithPopup = vi.mocked(signInWithPopup);
    const mockedSignInWithRedirect = vi.mocked(signInWithRedirect);
    const mockedGetRedirectResult = vi.mocked(getRedirectResult);

    beforeEach(() => {
        mockedSignInWithPopup.mockResolvedValue(undefined as never);
        mockedSignInWithRedirect.mockResolvedValue(undefined as never);
        mockedGetRedirectResult.mockResolvedValue(null as never);
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it("renders the login button and logo", () => {
        render(<Login />);

        expect(
            screen.getByRole("button", { name: /Google アカウントでログイン/i })
        ).toBeInTheDocument();
        expect(screen.getByAltText("Chat アプリのロゴ")).toBeInTheDocument();
    });

    it("starts sign-in when the button is clicked", async () => {
        render(<Login />);
        await userEvent.click(
            screen.getByRole("button", { name: /Google アカウントでログイン/i })
        );

        expect(mockedSignInWithPopup).toHaveBeenCalledTimes(1);
    });

    it("falls back to signInWithRedirect when the popup is blocked", async () => {
        mockedSignInWithPopup.mockRejectedValueOnce({ code: "auth/popup-blocked" });
        render(<Login />);

        await userEvent.click(
            screen.getByRole("button", { name: /Google アカウントでログイン/i })
        );

        await waitFor(() => {
            expect(mockedSignInWithRedirect).toHaveBeenCalledTimes(1);
        });
    });

    it("shows a retry message when the redirect state is missing", async () => {
        mockedGetRedirectResult.mockRejectedValueOnce({
            code: "auth/internal-error",
            message:
                "Unable to process request due to missing initial state. This may happen if browser sessionStorage is inaccessible or accidentally cleared.",
        });

        render(<Login />);

        const alert = await screen.findByRole("alert");
        expect(alert).toHaveTextContent(/セッション情報を復元できませんでした/);
    });
});
