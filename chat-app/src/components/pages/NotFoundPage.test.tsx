import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { NotFoundPage } from "./NotFoundPage";

describe("NotFoundPage", () => {
    const originalTitle = document.title;
    afterEach(() => {
        document.title = originalTitle;
    });

    it("renders heading and a link back home", () => {
        render(
            <MemoryRouter>
                <NotFoundPage />
            </MemoryRouter>
        );
        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("404");
        expect(screen.getByRole("link", { name: "ホームに戻る" })).toHaveAttribute("href", "/");
    });

    it("sets the document title while mounted and restores it on unmount", () => {
        document.title = "Chat";
        const { unmount } = render(
            <MemoryRouter>
                <NotFoundPage />
            </MemoryRouter>
        );
        expect(document.title).toBe("404 ページが見つかりません");
        unmount();
        expect(document.title).toBe("Chat");
    });
});
