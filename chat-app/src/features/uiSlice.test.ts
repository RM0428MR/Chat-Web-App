import { describe, it, expect, vi, beforeEach } from "vitest";
import {
    uiReducer as reducer,
    setTheme,
    toggleTheme,
    setSidebarOpen,
    toggleSidebar,
    setCreateChannelModalOpen,
    addToast,
    removeToast,
} from "./uiSlice";
import { UIState } from "../Types";

const createInitialState = (overrides?: Partial<UIState>): UIState => ({
    theme: "dark",
    sidebarOpen: false,
    toasts: [],
    createChannelModalOpen: false,
    ...overrides,
});

describe("uiSlice", () => {
    beforeEach(() => {
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {});
        vi.spyOn(Storage.prototype, "getItem").mockReturnValue(null);
    });

    describe("theme", () => {
        it("sets theme to light", () => {
            const state = createInitialState({ theme: "dark" });
            const next = reducer(state, setTheme("light"));
            expect(next.theme).toBe("light");
        });

        it("toggles theme from dark to light", () => {
            const state = createInitialState({ theme: "dark" });
            const next = reducer(state, toggleTheme());
            expect(next.theme).toBe("light");
        });

        it("toggles theme from light to dark", () => {
            const state = createInitialState({ theme: "light" });
            const next = reducer(state, toggleTheme());
            expect(next.theme).toBe("dark");
        });

        it("persists theme to localStorage", () => {
            const state = createInitialState({ theme: "dark" });
            reducer(state, setTheme("light"));
            expect(localStorage.setItem).toHaveBeenCalledWith("theme", "light");
        });

        it("does not throw when localStorage is unavailable (SSR/test)", () => {
            const originalDescriptor = Object.getOwnPropertyDescriptor(
                globalThis,
                "localStorage"
            );
            Object.defineProperty(globalThis, "localStorage", {
                configurable: true,
                value: undefined,
            });
            try {
                const state = createInitialState({ theme: "dark" });
                expect(() => reducer(state, setTheme("light"))).not.toThrow();
                expect(() => reducer(state, toggleTheme())).not.toThrow();
            } finally {
                if (originalDescriptor) {
                    Object.defineProperty(
                        globalThis,
                        "localStorage",
                        originalDescriptor
                    );
                }
            }
        });

        it("swallows localStorage.setItem errors (private mode)", () => {
            vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
                throw new Error("QuotaExceeded");
            });
            const state = createInitialState({ theme: "dark" });
            expect(() => reducer(state, setTheme("light"))).not.toThrow();
        });
    });

    describe("sidebar", () => {
        it("sets sidebar open", () => {
            const state = createInitialState();
            const next = reducer(state, setSidebarOpen(true));
            expect(next.sidebarOpen).toBe(true);
        });

        it("toggles sidebar", () => {
            const state = createInitialState({ sidebarOpen: false });
            const next = reducer(state, toggleSidebar());
            expect(next.sidebarOpen).toBe(true);
        });
    });

    describe("createChannelModal", () => {
        it("opens modal", () => {
            const state = createInitialState();
            const next = reducer(state, setCreateChannelModalOpen(true));
            expect(next.createChannelModalOpen).toBe(true);
        });
    });

    describe("toasts", () => {
        it("adds a toast", () => {
            const state = createInitialState();
            const next = reducer(
                state,
                addToast({ kind: "success", message: "Done" })
            );
            expect(next.toasts).toHaveLength(1);
            expect(next.toasts[0]?.message).toBe("Done");
            expect(next.toasts[0]?.kind).toBe("success");
        });

        it("limits toasts to 3", () => {
            let state = createInitialState();
            state = reducer(state, addToast({ kind: "info", message: "1" }));
            state = reducer(state, addToast({ kind: "info", message: "2" }));
            state = reducer(state, addToast({ kind: "info", message: "3" }));
            state = reducer(state, addToast({ kind: "info", message: "4" }));
            expect(state.toasts).toHaveLength(3);
            expect(state.toasts[0]?.message).toBe("2");
        });

        it("removes a toast by id", () => {
            let state = createInitialState();
            state = reducer(
                state,
                addToast({ kind: "info", message: "test" })
            );
            const toastId = state.toasts[0]!.id;
            state = reducer(state, removeToast(toastId));
            expect(state.toasts).toHaveLength(0);
        });
    });
});
