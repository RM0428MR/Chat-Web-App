import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { UIState, ThemeMode, Toast, ToastId, asToastId } from "../Types";

const getInitialTheme = (): ThemeMode => {
    if (typeof localStorage !== "undefined") {
        const stored = localStorage.getItem("theme");
        if (stored === "light" || stored === "dark") return stored;
    }
    if (
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function"
    ) {
        return window.matchMedia("(prefers-color-scheme: light)").matches
            ? "light"
            : "dark";
    }
    return "dark";
};

const initialState: UIState = {
    theme: getInitialTheme(),
    sidebarOpen: false,
    toasts: [],
    createChannelModalOpen: false,
};

const createToastId = (): ToastId =>
    asToastId(Date.now().toString(36) + Math.random().toString(36).slice(2));

export const uiSlice = createSlice({
    name: "ui",
    initialState,
    reducers: {
        setTheme: (state, action: PayloadAction<ThemeMode>) => {
            state.theme = action.payload;
            localStorage.setItem("theme", action.payload);
        },
        toggleTheme: (state) => {
            state.theme = state.theme === "dark" ? "light" : "dark";
            localStorage.setItem("theme", state.theme);
        },
        setSidebarOpen: (state, action: PayloadAction<boolean>) => {
            state.sidebarOpen = action.payload;
        },
        toggleSidebar: (state) => {
            state.sidebarOpen = !state.sidebarOpen;
        },
        setCreateChannelModalOpen: (state, action: PayloadAction<boolean>) => {
            state.createChannelModalOpen = action.payload;
        },
        addToast: {
            reducer: (state, action: PayloadAction<Toast>) => {
                state.toasts.push(action.payload);
                if (state.toasts.length > 3) {
                    state.toasts.shift();
                }
            },
            prepare: (payload: Omit<Toast, "id">) => ({
                payload: {
                    ...payload,
                    id: createToastId(),
                },
            }),
        },
        removeToast: (state, action: PayloadAction<ToastId>) => {
            state.toasts = state.toasts.filter((t) => t.id !== action.payload);
        },
    },
});

export const {
    setTheme,
    toggleTheme,
    setSidebarOpen,
    toggleSidebar,
    setCreateChannelModalOpen,
    addToast,
    removeToast,
} = uiSlice.actions;

export default uiSlice.reducer;
