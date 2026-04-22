import { describe, it, expect } from "vitest";
import {
    userReducer as reducer,
    login,
    logout,
    selectAuthUser,
    selectAuthReady,
    selectIsAuthenticated,
} from "./userSlice";

describe("userSlice", () => {
    it("initialises with authReady=false so UI can await onAuthStateChanged", () => {
        const state = reducer(undefined, { type: "@@init" });
        expect(state.user).toBeNull();
        expect(state.authReady).toBe(false);
    });

    it("stores the authenticated user and flips authReady", () => {
        const user = {
            uid: "user-1",
            photoUrl: "https://example.com/photo.png",
            displayName: "Test User",
        };

        const nextState = reducer(undefined, login(user));

        expect(nextState.user).toEqual(user);
        expect(nextState.authReady).toBe(true);
    });

    it("clears the user on logout and marks authReady=true", () => {
        const currentState = {
            user: {
                uid: "user-1",
                photoUrl: null,
                displayName: "Test User",
            },
            authReady: false,
        };

        const nextState = reducer(currentState, logout());

        expect(nextState.user).toBeNull();
        expect(nextState.authReady).toBe(true);
    });

    it("exposes selectors for the current user", () => {
        const state = {
            user: {
                user: { uid: "u", photoUrl: null, displayName: "n" },
                authReady: true,
            },
        } as Parameters<typeof selectAuthUser>[0];

        expect(selectAuthUser(state)?.uid).toBe("u");
        expect(selectAuthReady(state)).toBe(true);
        expect(selectIsAuthenticated(state)).toBe(true);
        expect(
            selectIsAuthenticated({
                user: { user: null, authReady: true },
            } as typeof state),
        ).toBe(false);
    });
});
