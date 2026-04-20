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
        getDocMock.mockResolvedValue({ exists: () => false });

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
            createdAt: "__ts__",
            updatedAt: "__ts__",
        });
        expect(publicPayload).toMatchObject({
            displayName: "Alice",
            createdAt: "__ts__",
        });
        expect(updateDocMock).not.toHaveBeenCalled();
    });

    it("updates both docs with just mutable fields when they already exist", async () => {
        getDocMock.mockResolvedValue({ exists: () => true });

        await syncUserProfile({ uid: "u2", displayName: "Bob", photoUrl: null });

        expect(updateDocMock).toHaveBeenCalledTimes(2);
        const [userCall, publicCall] = updateDocMock.mock.calls;
        expect(userCall[0]).toMatchObject({ _path: "users/u2" });
        expect(userCall[1]).toMatchObject({
            displayName: "Bob",
            photoUrl: null,
            updatedAt: "__ts__",
        });
        expect(userCall[1]).not.toHaveProperty("createdAt");
        expect(publicCall[0]).toMatchObject({ _path: "publicProfiles/u2" });
        expect(publicCall[1]).not.toHaveProperty("createdAt");

        expect(setDocMock).not.toHaveBeenCalled();
    });

    it("creates publicProfiles/{uid} with createdAt when /users already exists but /publicProfiles does not (REV-legacy)", async () => {
        // /users は旧コード時代から存在するが /publicProfiles はまだ無い
        // というレガシーケース。旧実装は setDoc(merge:true) で createdAt 抜きの
        // create を送っていて rule に弾かれていた。
        getDocMock
            .mockResolvedValueOnce({ exists: () => true })
            .mockResolvedValueOnce({ exists: () => false });

        await syncUserProfile({ uid: "u4", displayName: "Carol", photoUrl: null });

        expect(updateDocMock).toHaveBeenCalledTimes(1);
        expect(updateDocMock.mock.calls[0][0]).toMatchObject({ _path: "users/u4" });

        expect(setDocMock).toHaveBeenCalledTimes(1);
        const [publicRef, publicPayload, options] = setDocMock.mock.calls[0];
        expect(publicRef).toMatchObject({ _path: "publicProfiles/u4" });
        expect(publicPayload).toMatchObject({
            displayName: "Carol",
            photoUrl: null,
            createdAt: "__ts__",
            updatedAt: "__ts__",
        });
        expect(options).toBeUndefined();
    });

    it("falls back to a placeholder display name when blank", async () => {
        getDocMock.mockResolvedValue({ exists: () => false });

        await syncUserProfile({ uid: "u3", displayName: "   ", photoUrl: null });

        const [[, userPayload]] = setDocMock.mock.calls;
        expect(userPayload.displayName).toBe("ユーザー");
    });
});
