import { render, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useChatScroll } from "./useChatScroll";
import type { MessageDocument } from "../Types";
import React from "react";

const makeMessage = (id: string): MessageDocument =>
    ({ id, message: id, uid: "u", createdAt: null }) as unknown as MessageDocument;

type Args = Parameters<typeof useChatScroll>[0];

const Harness = React.forwardRef<HTMLDivElement, { args: Args }>(({ args }, _fwdRef) => {
    const { chatMessageRef, messageEndRef, sentinelRef, handleScroll } = useChatScroll(args);
    return (
        <div
            ref={chatMessageRef as React.RefObject<HTMLDivElement>}
            onScroll={handleScroll}
            data-testid="container"
        >
            <div ref={sentinelRef as React.RefObject<HTMLDivElement>} data-testid="sentinel" />
            <div ref={messageEndRef as React.RefObject<HTMLDivElement>} data-testid="end" />
        </div>
    );
});

describe("useChatScroll", () => {
    let observerInstances: Array<{
        observe: ReturnType<typeof vi.fn>;
        disconnect: ReturnType<typeof vi.fn>;
        trigger: (entry: Partial<IntersectionObserverEntry>) => void;
    }> = [];

    beforeEach(() => {
        observerInstances = [];
        class FakeIO {
            cb: IntersectionObserverCallback;
            observe = vi.fn();
            disconnect = vi.fn();
            trigger = (entry: Partial<IntersectionObserverEntry>) => {
                this.cb([entry as IntersectionObserverEntry], this as unknown as IntersectionObserver);
            };
            constructor(cb: IntersectionObserverCallback) {
                this.cb = cb;
                observerInstances.push(this);
            }
            takeRecords() { return []; }
            unobserve() {}
            root = null;
            rootMargin = "";
            thresholds = [];
        }
        // @ts-expect-error stub
        window.IntersectionObserver = FakeIO;
        Element.prototype.scrollIntoView = vi.fn();
        window.matchMedia =
            window.matchMedia ||
            ((() => ({
                matches: false,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
            })) as unknown as typeof window.matchMedia);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("scrolls to bottom when a new latest message arrives and user is near bottom", () => {
        const scrollSpy = vi.fn();
        Element.prototype.scrollIntoView = scrollSpy;

        const args: Args = {
            messages: [makeMessage("m1")],
            loadMore: vi.fn(),
            loadingMore: false,
            hasMore: true,
            loading: false,
        };
        const { rerender } = render(<Harness args={args} />);
        scrollSpy.mockClear();

        rerender(<Harness args={{ ...args, messages: [makeMessage("m1"), makeMessage("m2")] }} />);
        expect(scrollSpy).toHaveBeenCalled();
    });

    it("calls loadMore when sentinel intersects and hasMore is true", () => {
        const loadMore = vi.fn();
        const args: Args = {
            messages: [],
            loadMore,
            loadingMore: false,
            hasMore: true,
            loading: false,
        };
        render(<Harness args={args} />);
        expect(observerInstances).toHaveLength(1);

        act(() => {
            observerInstances[0].trigger({ isIntersecting: true });
        });
        expect(loadMore).toHaveBeenCalledTimes(1);
    });

    it("does not call loadMore when hasMore is false", () => {
        const loadMore = vi.fn();
        const args: Args = {
            messages: [],
            loadMore,
            loadingMore: false,
            hasMore: false,
            loading: false,
        };
        render(<Harness args={args} />);
        act(() => {
            observerInstances[0].trigger({ isIntersecting: true });
        });
        expect(loadMore).not.toHaveBeenCalled();
    });

    it("does not call loadMore while loadingMore or loading", () => {
        const loadMore = vi.fn();
        const { rerender } = render(
            <Harness
                args={{
                    messages: [],
                    loadMore,
                    loadingMore: true,
                    hasMore: true,
                    loading: false,
                }}
            />
        );
        act(() => {
            observerInstances[0].trigger({ isIntersecting: true });
        });
        expect(loadMore).not.toHaveBeenCalled();

        rerender(
            <Harness
                args={{
                    messages: [],
                    loadMore,
                    loadingMore: false,
                    hasMore: true,
                    loading: true,
                }}
            />
        );
        act(() => {
            observerInstances.at(-1)!.trigger({ isIntersecting: true });
        });
        expect(loadMore).not.toHaveBeenCalled();
    });

    it("disconnects the observer on unmount", () => {
        const args: Args = {
            messages: [],
            loadMore: vi.fn(),
            loadingMore: false,
            hasMore: true,
            loading: false,
        };
        const { unmount } = render(<Harness args={args} />);
        unmount();
        expect(observerInstances[0].disconnect).toHaveBeenCalled();
    });
});
