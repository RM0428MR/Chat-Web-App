import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { AuthUser, UserState } from "../Types";

const initialState: UserState = {
    user: null,
};

export const userSlice = createSlice({
    name: "user", 
    initialState,
    reducers: {
        login: (state, action: PayloadAction<AuthUser>) => {
            state.user = action.payload;
        },
        logout: (state) => {
            state.user = null;
        }
    }
});

export const { login, logout } = userSlice.actions;
export default userSlice.reducer;
