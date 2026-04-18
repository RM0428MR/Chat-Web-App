import { beforeEach, describe, expect, it, vi } from "vitest";

const getDocMock = vi.fn();
const setDocMock = vi.fn();
const updateDocMock = vi.fn();
const docMock = vi.fn((_db: unknown, collectionName: string, id: string) => ({
    _path: `${collectionName}/${id}`,
}));

vi.mock("firebase/firestore", () => ({
    doc: (...args: unknown[]) => docMock(...(args as [unknown, string, string])),
    getDoc: (...args: unknown[]) => getDocMock(...args),
    setDoc: (...args: unknown[]) => setDocMock(...args),
    updateDoc: (...args: unknown[]) => updateDocMock(...args),
    serverTimestamp: () => "__ts__",
}));

vi.mock("../firebase", () => ({
    db: { __mock: true },
}));

import { syncUserProfile } from "./syncUserProfile";

beforeEach(() => {
    getDocMock.mockReset();
    setDocMock.mockReset();
    updateDocMock.mockReset();
    docMock.mockClear();
});

describe("syncUserProfile", () => {
    it("creates both users/{uid} and publicProfiles/{uid} on first sync", async () => {
        getDocMock.mockResolvedValueOnce({ exists: () => false });

        await syncUserProfile({
            uid: "u1",
            displayName: "Alice",
            photoUrl: "https://example.com/a.png",
        });

        expect(setDocMock).toHaveBeenCalledTimes(2);
        const [[usersRef, userPayload], [publicRef, publicPayload]] =
            setDocMock.mock.calls;
        expect(usersRef).toMatchObject({ _path: "users/u1" });
        expect(publicRef).toMatchObject({ _path: "publicProfiles/u1" });
        expect(userPayload).toMatchObject({
            displayName: "Alice",
            photoUrl: "https://example.com/a.png",
        });
        expect(publicPayload).toMatchObject({
            displayName: "Alice",
            photoUrl: "https://example.com/a.png",
        });
        expect(updateDocMock).not.toHaveBeenCalled();
    });

    it("updates users/{uid} and merges into publicProfiles/{uid} when profile exists", async () => {
        getDocMock.mockResolvedValueOnce({ exists: () => true });

        await syncUserProfile({ uid: "u2", displayName: "Bob", photoUrl: null });

        expect(updateDocMock).toHaveBeenCalledTimes(1);
        const [usersRef, userPayload] = updateDocMock.mock.calls[0];
        expect(usersRef).toMatchObject({ _path: "users/u2" });
        expect(userPayload).toMatchObject({
            displayName: "Bob",
            photoUrl: null,
        });

        expect(setDocMock).toHaveBeenCalledTimes(1);
        const [publicRef, publicPayload, options] = setDocMock.mock.calls[0];
        expect(publicRef).toMatchObject({ _path: "publicProfiles/u2" });
        expect(publicPayload).toMatchObject({ displayName: "Bob" });
        expect(options).toEqual({ merge: true });
    });

    it("falls back to a placeholder display name when blank", async () => {
        getDocMock.mockResolvedValueOnce({ exists: () => false });

        await syncUserProfile({ uid: "u3", displayName: "   ", photoUrl: null });

        const [[, userPayload]] = setDocMock.mock.calls;
        expect(userPayload.displayName).toBe("ユーザー");
    });
});
