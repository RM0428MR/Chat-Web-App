import { describe, it, expect } from "vitest";
import {
    userReducer as reducer,
    login,
    logout,
    selectAuthUser,
    selectIsAuthenticated,
} from "./userSlice";

describe("userSlice", () => {
    it("stores the authenticated user", () => {
        const user = {
            uid: "user-1",
            photoUrl: "https://example.com/photo.png",
            displayName: "Test User",
        };

        const nextState = reducer(undefined, login(user));

        expect(nextState.user).toEqual(user);
    });

    it("clears the user on logout", () => {
        const currentState = {
            user: {
                uid: "user-1",
                photoUrl: null,
                displayName: "Test User",
            },
        };

        const nextState = reducer(currentState, logout());

        expect(nextState.user).toBeNull();
    });

    it("exposes selectors for the current user", () => {
        const state = {
            user: {
                user: { uid: "u", photoUrl: null, displayName: "n" },
            },
        } as Parameters<typeof selectAuthUser>[0];

        expect(selectAuthUser(state)?.uid).toBe("u");
        expect(selectIsAuthenticated(state)).toBe(true);
        expect(selectIsAuthenticated({ user: { user: null } } as typeof state)).toBe(
            false,
        );
    });
});
