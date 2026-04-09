import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { UIState, ThemeMode, Toast } from "../Types";

const getInitialTheme = (): ThemeMode => {
    const stored = localStorage.getItem("theme");
    if (stored === "light" || stored === "dark") return stored;
    return window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark";
};

const initialState: UIState = {
    theme: getInitialTheme(),
    sidebarOpen: false,
    toasts: [],
    createChannelModalOpen: false,
};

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
        addToast: (state, action: PayloadAction<Omit<Toast, "id">>) => {
            const id = Date.now().toString(36) + Math.random().toString(36).slice(2);
            state.toasts.push({ ...action.payload, id });
            if (state.toasts.length > 3) {
                state.toasts.shift();
            }
        },
        removeToast: (state, action: PayloadAction<string>) => {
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
