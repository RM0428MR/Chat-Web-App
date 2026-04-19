import { act, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastContainer } from "./ToastContainer";
import { uiReducer, addToast } from "../../features/uiSlice";

const makeStore = () =>
    configureStore({
        reducer: {
            ui: uiReducer,
        },
    });

describe("ToastContainer", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it("renders nothing when there are no toasts", () => {
        const store = makeStore();
        const { container } = render(
            <Provider store={store}>
                <ToastContainer />
            </Provider>,
        );
        expect(container.firstChild).toBeNull();
    });

    it("auto-dismisses the latest toast after 5s", () => {
        const store = makeStore();
        render(
            <Provider store={store}>
                <ToastContainer />
            </Provider>,
        );
        act(() => {
            store.dispatch(addToast({ kind: "success", message: "ok" }));
        });
        expect(screen.getByText("ok")).toBeDefined();
        act(() => {
            vi.advanceTimersByTime(5000);
        });
        expect(screen.queryByText("ok")).toBeNull();
    });

    it("dismisses a toast when the close button is clicked", () => {
        const store = makeStore();
        render(
            <Provider store={store}>
                <ToastContainer />
            </Provider>,
        );
        act(() => {
            store.dispatch(addToast({ kind: "error", message: "ng" }));
        });
        expect(screen.getByText("ng")).toBeDefined();
        fireEvent.click(screen.getByRole("button", { name: "通知を閉じる" }));
        expect(screen.queryByText("ng")).toBeNull();
    });
});
