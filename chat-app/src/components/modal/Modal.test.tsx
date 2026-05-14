import { fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { Modal } from "./Modal";

const noop = () => {};

// jsdom lacks HTMLDialogElement.showModal/close; provide a minimal polyfill.
beforeAll(() => {
    const proto = HTMLDialogElement.prototype as unknown as {
        showModal?: () => void;
        show?: () => void;
        close?: () => void;
    };
    if (typeof proto.showModal !== "function") {
        proto.showModal = function (this: HTMLDialogElement) {
            this.setAttribute("open", "");
            (this as unknown as { open: boolean }).open = true;
        };
    }
    if (typeof proto.show !== "function") {
        proto.show = function (this: HTMLDialogElement) {
            this.setAttribute("open", "");
            (this as unknown as { open: boolean }).open = true;
        };
    }
    if (typeof proto.close !== "function") {
        proto.close = function (this: HTMLDialogElement) {
            this.removeAttribute("open");
            (this as unknown as { open: boolean }).open = false;
        };
    }
});

describe("Modal", () => {
    it("does not render the dialog as visible when open=false", () => {
        render(
            <Modal open={false} title="Hello" onClose={noop}>
                body
            </Modal>,
        );
        const dialog = screen.getByRole("dialog", { hidden: true });
        expect((dialog as HTMLDialogElement).open).toBe(false);
    });

    it("opens the dialog and focuses initialFocusRef on open", async () => {
        const initialFocusRef = createRef<HTMLInputElement>();
        render(
            <Modal
                open
                title="Focus test"
                onClose={noop}
                initialFocusRef={initialFocusRef as React.RefObject<HTMLElement | null>}
            >
                <input ref={initialFocusRef} aria-label="initial" />
            </Modal>,
        );
        const dialog = screen.getByRole("dialog");
        expect((dialog as HTMLDialogElement).open).toBe(true);
        await new Promise((r) => requestAnimationFrame(() => r(undefined)));
        expect(document.activeElement).toBe(initialFocusRef.current);
    });

    it("calls onClose when Escape is pressed", () => {
        const onClose = vi.fn();
        render(
            <Modal open title="Esc" onClose={onClose}>
                body
            </Modal>,
        );
        fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("calls onClose when the backdrop (dialog element) is clicked", () => {
        const onClose = vi.fn();
        render(
            <Modal open title="Backdrop" onClose={onClose}>
                <p data-testid="inner">inner</p>
            </Modal>,
        );
        const dialog = screen.getByRole("dialog");
        fireEvent.click(dialog);
        expect(onClose).toHaveBeenCalledTimes(1);

        onClose.mockClear();
        fireEvent.click(screen.getByTestId("inner"));
        expect(onClose).not.toHaveBeenCalled();
    });

    it("calls onClose on the native cancel event (ESC fallback)", () => {
        const onClose = vi.fn();
        render(
            <Modal open title="Cancel" onClose={onClose}>
                body
            </Modal>,
        );
        fireEvent(screen.getByRole("dialog"), new Event("cancel", { bubbles: false, cancelable: true }));
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
