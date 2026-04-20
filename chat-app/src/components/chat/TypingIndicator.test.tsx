import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TypingIndicator } from "./TypingIndicator";

describe("TypingIndicator", () => {
    it("renders nothing when there are no typing users", () => {
        const { container } = render(<TypingIndicator typingUsers={[]} />);
        expect(container.firstChild).toBeNull();
    });

    it("shows a single-user label", () => {
        render(
            <TypingIndicator typingUsers={[{ uid: "u1", displayName: "Alice" }]} />
        );
        expect(screen.getByText(/Aliceが入力中/)).toBeInTheDocument();
    });

    it("joins multiple users with a 、 separator", () => {
        render(
            <TypingIndicator
                typingUsers={[
                    { uid: "u1", displayName: "Alice" },
                    { uid: "u2", displayName: "Bob" },
                ]}
            />
        );
        expect(screen.getByText(/Alice、Bobが入力中/)).toBeInTheDocument();
    });

    it("exposes live-region semantics so screen readers announce updates", () => {
        const { container } = render(
            <TypingIndicator typingUsers={[{ uid: "u1", displayName: "Alice" }]} />
        );
        const region = container.querySelector(".typingIndicator");
        expect(region).toHaveAttribute("aria-live", "polite");
        expect(region).toHaveAttribute("aria-atomic", "true");
    });
});
