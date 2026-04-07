import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { signInWithPopup } from "firebase/auth";
import type { ButtonHTMLAttributes, PropsWithChildren } from "react";
import Login from "./Login";

jest.mock("firebase/auth", () => ({
    signInWithPopup: jest.fn(),
}));

jest.mock("../../firebase", () => ({
    auth: {},
    provider: {},
}));

jest.mock("@mui/material/Button", () => {
    const MockButton = ({
        children,
        ...props
    }: PropsWithChildren<ButtonHTMLAttributes<HTMLButtonElement>>) => (
        <button type="button" {...props}>
            {children}
        </button>
    );

    return MockButton;
});

describe("Login", () => {
    const mockedSignInWithPopup = signInWithPopup as jest.MockedFunction<
        typeof signInWithPopup
    >;

    beforeEach(() => {
        mockedSignInWithPopup.mockResolvedValue(undefined as never);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it("renders the login button and logo", () => {
        render(<Login />);

        expect(
            screen.getByRole("button", { name: "ログイン" })
        ).toBeInTheDocument();
        expect(screen.getByAltText("Chat app logo")).toBeInTheDocument();
    });

    it("starts sign-in when the button is clicked", async () => {
        render(<Login />);
        await userEvent.click(screen.getByRole("button", { name: "ログイン" }));

        expect(mockedSignInWithPopup).toHaveBeenCalledTimes(1);
    });
});
