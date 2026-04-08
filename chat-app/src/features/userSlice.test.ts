import { describe, it, expect } from "vitest";
import reducer, { login, logout } from "./userSlice";

describe("userSlice", () => {
    it("stores the authenticated user", () => {
        const user = {
            uid: "user-1",
            photo: "https://example.com/photo.png",
            email: "user@example.com",
            displayName: "Test User",
        };

        const nextState = reducer(undefined, login(user));

        expect(nextState.user).toEqual(user);
    });

    it("clears the user on logout", () => {
        const currentState = {
            user: {
                uid: "user-1",
                photo: null,
                email: "user@example.com",
                displayName: "Test User",
            },
        };

        const nextState = reducer(currentState, logout());

        expect(nextState.user).toBeNull();
    });
});
