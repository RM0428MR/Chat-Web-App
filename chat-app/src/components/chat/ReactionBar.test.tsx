import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ReactionBar, type Reaction } from "./ReactionBar";

describe("ReactionBar", () => {
    it("renders nothing when reactions is empty", () => {
        const { container } = render(
            <ReactionBar reactions={[]} currentUserId="me" onToggle={vi.fn()} />
        );
        expect(container.firstChild).toBeNull();
    });

    it("renders a chip per reaction with count and emoji", () => {
        const reactions: Reaction[] = [
            { emoji: "👍", userIds: ["a", "b"] },
            { emoji: "🎉", userIds: ["c"] },
        ];
        render(
            <ReactionBar reactions={reactions} currentUserId="me" onToggle={vi.fn()} />
        );
        expect(screen.getAllByRole("button")).toHaveLength(2);
        expect(screen.getByText("2")).toBeInTheDocument();
        expect(screen.getByText("1")).toBeInTheDocument();
    });

    it("marks the chip active (aria-pressed) when the current user reacted", () => {
        const reactions: Reaction[] = [
            { emoji: "👍", userIds: ["me", "b"] },
            { emoji: "🎉", userIds: ["c"] },
        ];
        render(
            <ReactionBar reactions={reactions} currentUserId="me" onToggle={vi.fn()} />
        );
        const buttons = screen.getAllByRole("button");
        expect(buttons[0]).toHaveAttribute("aria-pressed", "true");
        expect(buttons[1]).toHaveAttribute("aria-pressed", "false");
    });

    it("calls onToggle with the emoji when a chip is clicked", async () => {
        const onToggle = vi.fn();
        render(
            <ReactionBar
                reactions={[{ emoji: "🔥", userIds: ["a"] }]}
                currentUserId="me"
                onToggle={onToggle}
            />
        );
        await userEvent.click(screen.getByRole("button"));
        expect(onToggle).toHaveBeenCalledWith("🔥");
    });
});
