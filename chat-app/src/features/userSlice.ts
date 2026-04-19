import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import {
    AuthUser,
    CompleteAuthUser,
    UserState,
    hasDisplayName,
} from "../Types";
import type { RootState } from "../app/store";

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
        },
    },
});

export const { login, logout } = userSlice.actions;
export const userReducer = userSlice.reducer;

// --- Selectors ---

export const selectAuthUser = (state: RootState): AuthUser | null =>
    state.user.user;
export const selectIsAuthenticated = (state: RootState): boolean =>
    state.user.user !== null;
/** displayName まで揃った user のみを返す。返り値が null なら呼び出し元は UI で
 *  「displayName を設定してください」と案内する等のフェイルセーフに進める。 */
export const selectCompleteAuthUser = (
    state: RootState,
): CompleteAuthUser | null =>
    hasDisplayName(state.user.user) ? state.user.user : null;
