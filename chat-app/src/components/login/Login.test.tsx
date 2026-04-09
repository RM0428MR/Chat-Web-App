import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { signInWithPopup, getRedirectResult } from "firebase/auth";
import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";
import Login from "./Login";

vi.mock("firebase/auth", () => ({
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
    const mockedGetRedirectResult = vi.mocked(getRedirectResult);

    beforeEach(() => {
        mockedSignInWithPopup.mockResolvedValue(undefined as never);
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
});
