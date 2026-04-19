import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ReactionPicker } from "./ReactionPicker";

describe("ReactionPicker", () => {
    it("starts closed: only the toggle is visible", () => {
        render(<ReactionPicker onSelect={vi.fn()} />);
        expect(screen.getByRole("button", { name: "リアクションを追加" })).toHaveAttribute(
            "aria-expanded",
            "false"
        );
        expect(screen.queryByRole("toolbar")).not.toBeInTheDocument();
    });

    it("opens the popover with 8 emoji buttons on toggle", async () => {
        render(<ReactionPicker onSelect={vi.fn()} />);
        await userEvent.click(screen.getByRole("button", { name: "リアクションを追加" }));

        const toolbar = screen.getByRole("toolbar", { name: "絵文字を選択" });
        expect(toolbar).toBeInTheDocument();
        // 8 emoji buttons + the toggle
        expect(screen.getAllByRole("button")).toHaveLength(9);
    });

    it("calls onSelect and closes when an emoji is chosen", async () => {
        const onSelect = vi.fn();
        render(<ReactionPicker onSelect={onSelect} />);
        await userEvent.click(screen.getByRole("button", { name: "リアクションを追加" }));
        await userEvent.click(screen.getByRole("button", { name: "👍" }));

        expect(onSelect).toHaveBeenCalledWith("👍");
        expect(screen.queryByRole("toolbar")).not.toBeInTheDocument();
    });

    it("closes when Escape is pressed", async () => {
        render(<ReactionPicker onSelect={vi.fn()} />);
        await userEvent.click(screen.getByRole("button", { name: "リアクションを追加" }));
        expect(screen.getByRole("toolbar")).toBeInTheDocument();

        await userEvent.keyboard("{Escape}");
        expect(screen.queryByRole("toolbar")).not.toBeInTheDocument();
    });

    it("closes when a click lands outside the picker", async () => {
        render(
            <div>
                <ReactionPicker onSelect={vi.fn()} />
                <button type="button">outside</button>
            </div>
        );
        await userEvent.click(screen.getByRole("button", { name: "リアクションを追加" }));
        expect(screen.getByRole("toolbar")).toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "outside" }));
        expect(screen.queryByRole("toolbar")).not.toBeInTheDocument();
    });
});
