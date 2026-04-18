import {
    assertFails,
    assertSucceeds,
    RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, setDoc } from "firebase/firestore";
import { getBytes, ref, uploadBytes } from "firebase/storage";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { createTestEnv } from "./setup";

const ALICE = "alice";
const BOB = "bob";
const CAROL = "carol";

let testEnv: RulesTestEnvironment;
const settle = (ms = 100) => new Promise((resolve) => setTimeout(resolve, ms));

beforeAll(async () => {
    testEnv = await createTestEnv();
});

afterAll(async () => {
    await testEnv.cleanup();
});

beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.clearStorage();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), "channels", "pub"), {
            channelName: "general",
            description: "",
            createdBy: ALICE,
            members: { [ALICE]: true, [BOB]: true },
            archived: false,
            isPublic: true,
            isDM: false,
            createdAt: new Date(),
            lastMessageAt: new Date(),
        });
        await setDoc(doc(ctx.firestore(), "channels", "priv"), {
            channelName: "private",
            description: "",
            createdBy: ALICE,
            members: { [ALICE]: true, [BOB]: true },
            archived: false,
            isPublic: false,
            isDM: false,
            createdAt: new Date(),
            lastMessageAt: new Date(),
        });
    });
    await settle();
});

describe("channel attachments read (SEC-2)", () => {
    beforeEach(async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
            await uploadBytes(
                ref(ctx.storage(), "channels/priv/attachments/secret.png"),
                new Uint8Array([1, 2, 3]),
                { contentType: "image/png" },
            );
        });
    });

    it("forbids non-member reads of private-channel attachments", async () => {
        const storage = testEnv.authenticatedContext(CAROL).storage();
        await assertFails(
            getBytes(ref(storage, "channels/priv/attachments/secret.png")),
        );
    });

    it("allows member reads of private-channel attachments", async () => {
        const storage = testEnv.authenticatedContext(BOB).storage();
        await assertSucceeds(
            getBytes(ref(storage, "channels/priv/attachments/secret.png")),
        );
    });
});

describe("channel attachments write", () => {
    it("forbids non-member writes", async () => {
        const storage = testEnv.authenticatedContext(CAROL).storage();
        await assertFails(
            uploadBytes(
                ref(storage, "channels/priv/attachments/a.png"),
                new Uint8Array([1]),
                { contentType: "image/png" },
            ),
        );
    });

    it("rejects disallowed content types", async () => {
        const storage = testEnv.authenticatedContext(ALICE).storage();
        await assertFails(
            uploadBytes(
                ref(storage, "channels/pub/attachments/a.exe"),
                new Uint8Array([1]),
                { contentType: "application/octet-stream" },
            ),
        );
    });

    it("rejects text/plainhtml (SEC-17)", async () => {
        const storage = testEnv.authenticatedContext(ALICE).storage();
        await assertFails(
            uploadBytes(
                ref(storage, "channels/pub/attachments/a.txt"),
                new Uint8Array([1]),
                { contentType: "text/plainhtml" },
            ),
        );
    });

    it("accepts text/plain exact match", async () => {
        const storage = testEnv.authenticatedContext(ALICE).storage();
        await assertSucceeds(
            uploadBytes(
                ref(storage, "channels/pub/attachments/a.txt"),
                new Uint8Array([1]),
                { contentType: "text/plain" },
            ),
        );
    });

    it("accepts text/plain;charset=utf-8", async () => {
        const storage = testEnv.authenticatedContext(ALICE).storage();
        await assertSucceeds(
            uploadBytes(
                ref(storage, "channels/pub/attachments/b.txt"),
                new Uint8Array([1]),
                { contentType: "text/plain; charset=utf-8" },
            ),
        );
    });
});

describe("user avatar", () => {
    it("allows self upload", async () => {
        const storage = testEnv.authenticatedContext(ALICE).storage();
        await assertSucceeds(
            uploadBytes(
                ref(storage, `users/${ALICE}/avatar/me.png`),
                new Uint8Array([1]),
                { contentType: "image/png" },
            ),
        );
    });

    it("forbids upload to another user's avatar path", async () => {
        const storage = testEnv.authenticatedContext(ALICE).storage();
        await assertFails(
            uploadBytes(
                ref(storage, `users/${BOB}/avatar/bob.png`),
                new Uint8Array([1]),
                { contentType: "image/png" },
            ),
        );
    });
});
