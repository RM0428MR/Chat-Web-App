import { configureStore } from "@reduxjs/toolkit";
import { userReducer } from "../features/userSlice";
import { channelReducer } from "../features/channelSlice";
import { uiReducer } from "../features/uiSlice";

export const store = configureStore({
    reducer: {
        user: userReducer,
        channel: channelReducer,
        ui: uiReducer,
    },
});

export type AppDispatch = typeof store.dispatch;
export type RootState = ReturnType<typeof store.getState>;
