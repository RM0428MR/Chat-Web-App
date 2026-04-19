import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useResetOnClose } from "./useResetOnClose";

describe("useResetOnClose", () => {
    it("invokes reset immediately when first rendered closed", () => {
        const reset = vi.fn();
        renderHook(() => useResetOnClose(false, reset));
        expect(reset).toHaveBeenCalledTimes(1);
    });

    it("does not invoke reset on the first render when open", () => {
        const reset = vi.fn();
        renderHook(() => useResetOnClose(true, reset));
        expect(reset).not.toHaveBeenCalled();
    });

    it("invokes reset when transitioning from open to closed", () => {
        const reset = vi.fn();
        const { rerender } = renderHook(({ open }) => useResetOnClose(open, reset), {
            initialProps: { open: true },
        });
        expect(reset).not.toHaveBeenCalled();

        rerender({ open: false });
        expect(reset).toHaveBeenCalledTimes(1);
    });

    it("does not invoke reset when transitioning closed → open", () => {
        const reset = vi.fn();
        const { rerender } = renderHook(({ open }) => useResetOnClose(open, reset), {
            initialProps: { open: false },
        });
        reset.mockClear();
        rerender({ open: true });
        expect(reset).not.toHaveBeenCalled();
    });

    it("uses the latest reset callback each time open flips to closed", () => {
        const first = vi.fn();
        const second = vi.fn();
        const { rerender } = renderHook(
            ({ open, reset }) => useResetOnClose(open, reset),
            { initialProps: { open: true, reset: first } }
        );

        rerender({ open: true, reset: second });
        rerender({ open: false, reset: second });

        expect(first).not.toHaveBeenCalled();
        expect(second).toHaveBeenCalledTimes(1);
    });
});
