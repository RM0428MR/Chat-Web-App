import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const reportErrorMock = vi.hoisted(() => vi.fn());
vi.mock("./reportError", () => ({ reportError: reportErrorMock }));

import { ErrorFallBack } from "./ErrorFallBack";

describe("ErrorFallBack", () => {
    beforeEach(() => {
        reportErrorMock.mockReset();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("renders the error message inside the details section", () => {
        const resetErrorBoundary = vi.fn();
        render(
            <ErrorFallBack
                error={new Error("boom")}
                resetErrorBoundary={resetErrorBoundary}
            />
        );

        expect(screen.getByRole("alert")).toBeInTheDocument();
        expect(screen.getByText("boom")).toBeInTheDocument();
    });

    it("reports the error to the observability sink once on mount", () => {
        const err = new Error("observed");
        render(<ErrorFallBack error={err} resetErrorBoundary={vi.fn()} />);
        expect(reportErrorMock).toHaveBeenCalledTimes(1);
        expect(reportErrorMock).toHaveBeenCalledWith(err, "ErrorFallBack");
    });

    it("calls resetErrorBoundary when the retry button is clicked", async () => {
        const resetErrorBoundary = vi.fn();
        render(
            <ErrorFallBack
                error={new Error("x")}
                resetErrorBoundary={resetErrorBoundary}
            />
        );
        await userEvent.click(screen.getByRole("button", { name: "再試行" }));
        expect(resetErrorBoundary).toHaveBeenCalledTimes(1);
    });

    it("reloads the page when the reload button is clicked", async () => {
        const reload = vi.fn();
        // jsdom's location.reload is not writable; redefine via getter/setter.
        const originalLocation = window.location;
        Object.defineProperty(window, "location", {
            configurable: true,
            value: { ...originalLocation, reload },
        });

        render(<ErrorFallBack error={new Error("x")} resetErrorBoundary={vi.fn()} />);
        await userEvent.click(screen.getByRole("button", { name: "ページを再読み込み" }));
        expect(reload).toHaveBeenCalledTimes(1);

        Object.defineProperty(window, "location", {
            configurable: true,
            value: originalLocation,
        });
    });
});
