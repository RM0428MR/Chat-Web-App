import {
    assertFails,
    assertSucceeds,
    RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDoc,
    serverTimestamp,
    setDoc,
    updateDoc,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { createTestEnv } from "./setup";

const ALICE = "alice";
const BOB = "bob";
const CAROL = "carol";

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
    testEnv = await createTestEnv();
});

afterAll(async () => {
    await testEnv.cleanup();
});

beforeEach(async () => {
    await testEnv.clearFirestore();
});

describe("users collection", () => {
    it("allows a user to create their own profile", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertSucceeds(
            setDoc(doc(db, "users", ALICE), {
                displayName: "Alice",
                photoUrl: null,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            }),
        );
    });

    it("rejects creating another user's profile", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            setDoc(doc(db, "users", BOB), {
                displayName: "Bob",
                photoUrl: null,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            }),
        );
    });

    it("rejects display name exceeding 32 chars", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            setDoc(doc(db, "users", ALICE), {
                displayName: "x".repeat(33),
                photoUrl: null,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            }),
        );
    });

    it("rejects unknown keys on create", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            setDoc(doc(db, "users", ALICE), {
                displayName: "Alice",
                photoUrl: null,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                role: "admin",
            }),
        );
    });

    it("forbids delete", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), "users", ALICE), {
                displayName: "Alice",
                photoUrl: null,
                createdAt: new Date(),
                updatedAt: new Date(),
            });
        });
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(deleteDoc(doc(db, "users", ALICE)));
    });

    it("allows reading own private user document only", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), "users", ALICE), {
                displayName: "Alice",
                photoUrl: null,
                createdAt: new Date(),
                updatedAt: new Date(),
            });
        });
        const aliceDb = testEnv.authenticatedContext(ALICE).firestore();
        const bobDb = testEnv.authenticatedContext(BOB).firestore();
        await assertSucceeds(getDoc(doc(aliceDb, "users", ALICE)));
        await assertFails(getDoc(doc(bobDb, "users", ALICE)));
    });
});

describe("publicProfiles collection", () => {
    it("allows a user to create their own public profile", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertSucceeds(
            setDoc(doc(db, "publicProfiles", ALICE), {
                displayName: "Alice",
                photoUrl: null,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            }),
        );
    });

    it("allows signed-in users to read another user's public profile", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), "publicProfiles", ALICE), {
                displayName: "Alice",
                photoUrl: null,
                createdAt: new Date(),
                updatedAt: new Date(),
            });
        });
        const db = testEnv.authenticatedContext(BOB).firestore();
        await assertSucceeds(getDoc(doc(db, "publicProfiles", ALICE)));
    });
});

describe("channels create", () => {
    it("allows creating a public channel with self as member", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertSucceeds(
            addDoc(collection(db, "channels"), {
                channelName: "general",
                description: "",
                createdBy: ALICE,
                members: { [ALICE]: true },
                archived: false,
                isPublic: true,
                isDM: false,
                createdAt: serverTimestamp(),
                lastMessageAt: serverTimestamp(),
            }),
        );
    });

    it("rejects DM channels with isPublic=true (SEC-4)", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            addDoc(collection(db, "channels"), {
                channelName: "dm",
                description: "",
                createdBy: ALICE,
                members: { [ALICE]: true, [BOB]: true },
                archived: false,
                isPublic: true,
                isDM: true,
                createdAt: serverTimestamp(),
                lastMessageAt: serverTimestamp(),
            }),
        );
    });

    it("rejects DM channels with != 2 members (SEC-14)", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            addDoc(collection(db, "channels"), {
                channelName: "dm",
                description: "",
                createdBy: ALICE,
                members: { [ALICE]: true, [BOB]: true, [CAROL]: true },
                archived: false,
                isPublic: false,
                isDM: true,
                createdAt: serverTimestamp(),
                lastMessageAt: serverTimestamp(),
            }),
        );
    });

    it("rejects creating a channel where self is not a member", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            addDoc(collection(db, "channels"), {
                channelName: "general",
                description: "",
                createdBy: ALICE,
                members: { [BOB]: true },
                archived: false,
                isPublic: true,
                isDM: false,
                createdAt: serverTimestamp(),
                lastMessageAt: serverTimestamp(),
            }),
        );
    });

    it("rejects description > 500 chars", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            addDoc(collection(db, "channels"), {
                channelName: "general",
                description: "x".repeat(501),
                createdBy: ALICE,
                members: { [ALICE]: true },
                archived: false,
                isPublic: true,
                isDM: false,
                createdAt: serverTimestamp(),
                lastMessageAt: serverTimestamp(),
            }),
        );
    });
});

describe("channels update — DM invite bypass (SEC-1)", () => {
    beforeEach(async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), "channels", "dm1"), {
                channelName: "dm",
                description: "",
                createdBy: ALICE,
                members: { [ALICE]: true, [BOB]: true },
                archived: false,
                isPublic: false,
                isDM: true,
                createdAt: new Date(),
                lastMessageAt: new Date(),
            });
        });
    });

    it("forbids adding a third member to a DM channel", async () => {
        const db = testEnv.authenticatedContext(BOB).firestore();
        await assertFails(
            updateDoc(doc(db, "channels", "dm1"), {
                members: { [ALICE]: true, [BOB]: true, [CAROL]: true },
            }),
        );
    });

    it("forbids flipping isDM on an existing DM channel", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            updateDoc(doc(db, "channels", "dm1"), {
                isDM: false,
            }),
        );
    });
});

describe("channels read access (SEC-8)", () => {
    beforeEach(async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), "channels", "priv-read"), {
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
            await setDoc(doc(ctx.firestore(), "channels", "pub-read"), {
                channelName: "general",
                description: "",
                createdBy: ALICE,
                members: { [ALICE]: true },
                archived: false,
                isPublic: true,
                isDM: false,
                createdAt: new Date(),
                lastMessageAt: new Date(),
            });
        });
    });

    it("forbids non-member reads of private channels", async () => {
        const db = testEnv.authenticatedContext(CAROL).firestore();
        await assertFails(getDoc(doc(db, "channels", "priv-read")));
    });

    it("allows signed-in reads of public channels", async () => {
        const db = testEnv.authenticatedContext(CAROL).firestore();
        await assertSucceeds(getDoc(doc(db, "channels", "pub-read")));
    });
});

describe("channels auto-join", () => {
    it("allows a non-member to self-join a public channel", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), "channels", "pub1"), {
                channelName: "general",
                description: "",
                createdBy: ALICE,
                members: { [ALICE]: true },
                archived: false,
                isPublic: true,
                isDM: false,
                createdAt: new Date(),
                lastMessageAt: new Date(),
            });
        });
        const db = testEnv.authenticatedContext(CAROL).firestore();
        await assertSucceeds(
            updateDoc(doc(db, "channels", "pub1"), {
                members: { [ALICE]: true, [CAROL]: true },
            }),
        );
    });

    it("forbids auto-join on archived public channels", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), "channels", "pub2"), {
                channelName: "old",
                description: "",
                createdBy: ALICE,
                members: { [ALICE]: true },
                archived: true,
                isPublic: true,
                isDM: false,
                createdAt: new Date(),
                lastMessageAt: new Date(),
            });
        });
        const db = testEnv.authenticatedContext(CAROL).firestore();
        await assertFails(
            updateDoc(doc(db, "channels", "pub2"), {
                members: { [ALICE]: true, [CAROL]: true },
            }),
        );
    });
});

describe("messages", () => {
    beforeEach(async () => {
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
            // SEC-15: author 照合に使う publicProfiles を先に仕込む。
            await setDoc(doc(ctx.firestore(), "publicProfiles", ALICE), {
                displayName: "Alice",
                photoUrl: null,
                createdAt: new Date(),
                updatedAt: new Date(),
            });
            await setDoc(doc(ctx.firestore(), "publicProfiles", BOB), {
                displayName: "Bob",
                photoUrl: null,
                createdAt: new Date(),
                updatedAt: new Date(),
            });
        });
    });

    // SEC-15: displayName / photoUrl を publicProfiles と違う値で投稿できない
    it("rejects spoofed author.displayName", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            addDoc(collection(db, "channels/pub/messages"), {
                text: "hi",
                author: { uid: ALICE, displayName: "Bob", photoUrl: null },
                mentioned: [],
                edited: false,
                deleted: false,
                pinned: false,
                pinnedAt: null,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            }),
        );
    });

    it("rejects spoofed author.uid", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            addDoc(collection(db, "channels/pub/messages"), {
                text: "hi",
                author: { uid: BOB, displayName: "Bob", photoUrl: null },
                mentioned: [],
                edited: false,
                deleted: false,
                pinned: false,
                pinnedAt: null,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            }),
        );
    });

    it("allows own message with correct shape", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertSucceeds(
            addDoc(collection(db, "channels/pub/messages"), {
                text: "hi",
                author: { uid: ALICE, displayName: "Alice", photoUrl: null },
                mentioned: [],
                edited: false,
                deleted: false,
                pinned: false,
                pinnedAt: null,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            }),
        );
    });

    it("rejects text > 2000 chars", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            addDoc(collection(db, "channels/pub/messages"), {
                text: "x".repeat(2001),
                author: { uid: ALICE, displayName: "Alice", photoUrl: null },
                mentioned: [],
                edited: false,
                deleted: false,
                pinned: false,
                pinnedAt: null,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            }),
        );
    });

    it("forbids hard delete (logical only)", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), "channels/pub/messages/m1"), {
                text: "hi",
                author: { uid: ALICE, displayName: "Alice", photoUrl: null },
                mentioned: [],
                edited: false,
                deleted: false,
                pinned: false,
                pinnedAt: null,
                createdAt: new Date(),
                updatedAt: new Date(),
            });
        });
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(deleteDoc(doc(db, "channels/pub/messages/m1")));
    });

    // SEC-12: 添付ファイルの URL スキームを検証する
    it("rejects attachments with non-https URL scheme", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            addDoc(collection(db, "channels/pub/messages"), {
                text: "hi",
                author: { uid: ALICE, displayName: "Alice", photoUrl: null },
                mentioned: [],
                edited: false,
                deleted: false,
                pinned: false,
                pinnedAt: null,
                attachments: [
                    {
                        name: "evil.js",
                        url: "javascript:alert(1)",
                        type: "text/plain",
                        size: 1,
                    },
                ],
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            }),
        );
    });

    it("accepts well-formed https attachments (SEC-12)", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertSucceeds(
            addDoc(collection(db, "channels/pub/messages"), {
                text: "hi",
                author: { uid: ALICE, displayName: "Alice", photoUrl: null },
                mentioned: [],
                edited: false,
                deleted: false,
                pinned: false,
                pinnedAt: null,
                attachments: [
                    {
                        name: "a.png",
                        url: "https://firebasestorage.googleapis.com/a.png",
                        type: "image/png",
                        size: 123,
                    },
                ],
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            }),
        );
    });

    it("accepts emulator loopback URLs for local E2E (SEC-12)", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        for (const url of [
            "http://127.0.0.1:9299/v0/b/demo.appspot.com/o/a.png?alt=media",
            "http://localhost:9299/v0/b/demo.appspot.com/o/b.png?alt=media",
        ]) {
            await assertSucceeds(
                addDoc(collection(db, "channels/pub/messages"), {
                    text: "hi",
                    author: {
                        uid: ALICE,
                        displayName: "Alice",
                        photoUrl: null,
                    },
                    mentioned: [],
                    edited: false,
                    deleted: false,
                    pinned: false,
                    pinnedAt: null,
                    attachments: [
                        {
                            name: "a.png",
                            url,
                            type: "image/png",
                            size: 123,
                        },
                    ],
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                }),
            );
        }
    });

    it("still rejects arbitrary http hosts that are not emulators", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            addDoc(collection(db, "channels/pub/messages"), {
                text: "hi",
                author: { uid: ALICE, displayName: "Alice", photoUrl: null },
                mentioned: [],
                edited: false,
                deleted: false,
                pinned: false,
                pinnedAt: null,
                attachments: [
                    {
                        name: "a.png",
                        url: "http://evil.example.com/a.png",
                        type: "image/png",
                        size: 123,
                    },
                ],
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            }),
        );
    });

    // REV-001: spoiler モードの添付は Firestore で受理される
    it("accepts attachments with optional spoiler flag (REV-001)", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertSucceeds(
            addDoc(collection(db, "channels/pub/messages"), {
                text: "hi",
                author: { uid: ALICE, displayName: "Alice", photoUrl: null },
                mentioned: [],
                edited: false,
                deleted: false,
                pinned: false,
                pinnedAt: null,
                attachments: [
                    {
                        name: "a.png",
                        url: "https://firebasestorage.googleapis.com/a.png",
                        type: "image/png",
                        size: 123,
                        spoiler: true,
                    },
                ],
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            }),
        );
    });

    it("rejects attachments when spoiler is not a boolean (REV-001)", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            addDoc(collection(db, "channels/pub/messages"), {
                text: "hi",
                author: { uid: ALICE, displayName: "Alice", photoUrl: null },
                mentioned: [],
                edited: false,
                deleted: false,
                pinned: false,
                pinnedAt: null,
                attachments: [
                    {
                        name: "a.png",
                        url: "https://firebasestorage.googleapis.com/a.png",
                        type: "image/png",
                        size: 123,
                        spoiler: "yes",
                    },
                ],
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            }),
        );
    });

    // SEC-20: 論理削除で text / attachments を必ず空にする
    it("rejects logical delete that keeps the original text (SEC-20)", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), "channels/pub/messages/m1"), {
                text: "secret",
                author: { uid: ALICE, displayName: "Alice", photoUrl: null },
                mentioned: [],
                edited: false,
                deleted: false,
                pinned: false,
                pinnedAt: null,
                createdAt: new Date(),
                updatedAt: new Date(),
            });
        });
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            updateDoc(doc(db, "channels/pub/messages/m1"), {
                deleted: true,
            }),
        );
    });

    it("allows logical delete that wipes text and attachments (SEC-20)", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), "channels/pub/messages/m1"), {
                text: "secret",
                author: { uid: ALICE, displayName: "Alice", photoUrl: null },
                mentioned: [],
                edited: false,
                deleted: false,
                pinned: false,
                pinnedAt: null,
                attachments: [
                    {
                        name: "a.png",
                        url: "https://firebasestorage.googleapis.com/a.png",
                        type: "image/png",
                        size: 123,
                    },
                ],
                createdAt: new Date(),
                updatedAt: new Date(),
            });
        });
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertSucceeds(
            updateDoc(doc(db, "channels/pub/messages/m1"), {
                text: "",
                attachments: [],
                deleted: true,
            }),
        );
    });
});

describe("reactions", () => {
    beforeEach(async () => {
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
            await setDoc(doc(ctx.firestore(), "publicProfiles", ALICE), {
                displayName: "Alice",
                photoUrl: null,
                createdAt: new Date(),
                updatedAt: new Date(),
            });
            await setDoc(doc(ctx.firestore(), "publicProfiles", BOB), {
                displayName: "Bob",
                photoUrl: null,
                createdAt: new Date(),
                updatedAt: new Date(),
            });
            await setDoc(doc(ctx.firestore(), "channels/pub/messages/m1"), {
                text: "hi",
                author: { uid: ALICE, displayName: "Alice", photoUrl: null },
                mentioned: [],
                edited: false,
                deleted: false,
                pinned: false,
                pinnedAt: null,
                createdAt: new Date(),
                updatedAt: new Date(),
            });
        });
    });

    it("allows adding own reaction via message update", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertSucceeds(
            updateDoc(doc(db, "channels/pub/messages/m1"), {
                [`reactions.${ALICE}`]: ["👍"],
            }),
        );
    });

    it("rejects modifying another user's reactions", async () => {
        // まず Bob のリアクションを仕込む。
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(
                doc(ctx.firestore(), "channels/pub/messages/m1"),
                { reactions: { [BOB]: ["👍"] } },
                { merge: true },
            );
        });
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            updateDoc(doc(db, "channels/pub/messages/m1"), {
                [`reactions.${BOB}`]: ["❤️"],
            }),
        );
    });

    it("allows toggling own reaction off", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(
                doc(ctx.firestore(), "channels/pub/messages/m1"),
                { reactions: { [ALICE]: ["👍"] } },
                { merge: true },
            );
        });
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertSucceeds(
            updateDoc(doc(db, "channels/pub/messages/m1"), {
                [`reactions.${ALICE}`]: [],
            }),
        );
    });

    it("rejects reactions payload that also mutates other fields", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            updateDoc(doc(db, "channels/pub/messages/m1"), {
                [`reactions.${ALICE}`]: ["👍"],
                text: "tampered",
            }),
        );
    });

    it("rejects writes to the legacy reactions subcollection", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            setDoc(doc(db, "channels/pub/messages/m1/reactions/r1"), {
                emoji: "👍",
                uid: ALICE,
                displayName: "Alice",
            }),
        );
    });
});

describe("typing indicator (SEC-16)", () => {
    beforeEach(async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), "channels", "pub"), {
                channelName: "general",
                description: "",
                createdBy: ALICE,
                members: { [ALICE]: true },
                archived: false,
                isPublic: true,
                isDM: false,
                createdAt: new Date(),
                lastMessageAt: new Date(),
            });
        });
    });

    it("rejects timestamp far in the future", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        const future = new Date(Date.now() + 60 * 60 * 1000);
        await assertFails(
            setDoc(doc(db, "channels/pub/typing", ALICE), {
                displayName: "Alice",
                timestamp: future,
            }),
        );
    });

    it("rejects writing typing indicator for another user", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            setDoc(doc(db, "channels/pub/typing", BOB), {
                displayName: "Alice",
                timestamp: serverTimestamp(),
            }),
        );
    });
});

describe("metrics (SEC-3)", () => {
    it("rejects unknown keys", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            setDoc(doc(db, "metrics", "2026-04-18"), {
                attackerField: "pwn",
            }),
        );
    });

    it("rejects invalid day format", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            setDoc(doc(db, "metrics", "not-a-date"), {
                messageCount: 1,
            }),
        );
    });

    it("allows well-formed counter update", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertSucceeds(
            setDoc(doc(db, "metrics", "2026-04-18"), {
                messageCount: 3,
            }),
        );
    });
});

describe("readState (未読管理) privacy", () => {
    it("allows a user to write their own readState", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertSucceeds(
            setDoc(doc(db, "readState", ALICE, "channels", "c1"), {
                lastReadAt: serverTimestamp(),
            }),
        );
    });

    it("allows a user to read their own readState", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), "readState", ALICE, "channels", "c1"), {
                lastReadAt: new Date(),
            });
        });
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertSucceeds(getDoc(doc(db, "readState", ALICE, "channels", "c1")));
    });

    it("forbids a user from reading another user's readState", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), "readState", ALICE, "channels", "c1"), {
                lastReadAt: new Date(),
            });
        });
        const db = testEnv.authenticatedContext(BOB).firestore();
        await assertFails(getDoc(doc(db, "readState", ALICE, "channels", "c1")));
    });

    it("forbids a user from writing to another user's readState", async () => {
        const db = testEnv.authenticatedContext(BOB).firestore();
        await assertFails(
            setDoc(doc(db, "readState", ALICE, "channels", "c1"), {
                lastReadAt: serverTimestamp(),
            }),
        );
    });

    it("forbids unauthenticated reads of readState", async () => {
        const db = testEnv.unauthenticatedContext().firestore();
        await assertFails(getDoc(doc(db, "readState", ALICE, "channels", "c1")));
    });
});

describe("messages replyTo structure (SEC-19)", () => {
    beforeEach(async () => {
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
            await setDoc(doc(ctx.firestore(), "publicProfiles", ALICE), {
                displayName: "Alice",
                photoUrl: null,
                createdAt: new Date(),
                updatedAt: new Date(),
            });
        });
    });

    const baseMessage = () => ({
        text: "reply",
        author: { uid: ALICE, displayName: "Alice", photoUrl: null },
        mentioned: [],
        edited: false,
        deleted: false,
        pinned: false,
        pinnedAt: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });

    it("rejects replyTo containing unknown keys", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            addDoc(collection(db, "channels/pub/messages"), {
                ...baseMessage(),
                replyTo: {
                    id: "m0",
                    text: "prev",
                    authorDisplayName: "Bob",
                    deleted: false,
                    injectedField: "pwn",
                },
            }),
        );
    });

    it("rejects replyTo.text exceeding 2000 chars", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            addDoc(collection(db, "channels/pub/messages"), {
                ...baseMessage(),
                replyTo: {
                    id: "m0",
                    text: "x".repeat(2001),
                    authorDisplayName: "Bob",
                    deleted: false,
                },
            }),
        );
    });

    it("rejects replyTo with wrong-typed deleted field", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            addDoc(collection(db, "channels/pub/messages"), {
                ...baseMessage(),
                replyTo: {
                    id: "m0",
                    text: "prev",
                    authorDisplayName: "Bob",
                    deleted: "no",
                },
            }),
        );
    });

    it("accepts a well-formed replyTo payload", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertSucceeds(
            addDoc(collection(db, "channels/pub/messages"), {
                ...baseMessage(),
                replyTo: {
                    id: "m0",
                    text: "prev",
                    authorDisplayName: "Bob",
                    deleted: false,
                },
            }),
        );
    });
});

describe("channels update — private-channel invites", () => {
    beforeEach(async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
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
    });

    it("allows an existing member to invite exactly one new member", async () => {
        const db = testEnv.authenticatedContext(BOB).firestore();
        await assertSucceeds(
            updateDoc(doc(db, "channels", "priv"), {
                members: { [ALICE]: true, [BOB]: true, [CAROL]: true },
            }),
        );
    });

    it("rejects inviting more than one new member at once", async () => {
        const DAVE = "dave";
        const db = testEnv.authenticatedContext(BOB).firestore();
        await assertFails(
            updateDoc(doc(db, "channels", "priv"), {
                members: {
                    [ALICE]: true,
                    [BOB]: true,
                    [CAROL]: true,
                    [DAVE]: true,
                },
            }),
        );
    });

    it("rejects invites from non-members", async () => {
        const db = testEnv.authenticatedContext(CAROL).firestore();
        await assertFails(
            updateDoc(doc(db, "channels", "priv"), {
                members: { [ALICE]: true, [BOB]: true, [CAROL]: true },
            }),
        );
    });

    it("rejects removing an existing member via the invite path", async () => {
        const db = testEnv.authenticatedContext(BOB).firestore();
        await assertFails(
            updateDoc(doc(db, "channels", "priv"), {
                members: { [BOB]: true, [CAROL]: true },
            }),
        );
    });
});

describe("messages pinned state validation", () => {
    beforeEach(async () => {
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
            await setDoc(doc(ctx.firestore(), "channels/pub/messages/m1"), {
                text: "hi",
                author: { uid: ALICE, displayName: "Alice", photoUrl: null },
                mentioned: [],
                edited: false,
                deleted: false,
                pinned: false,
                pinnedAt: null,
                createdAt: new Date(),
                updatedAt: new Date(),
            });
        });
    });

    it("rejects pinned=true without a pinnedAt timestamp", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            updateDoc(doc(db, "channels/pub/messages/m1"), {
                pinned: true,
                pinnedAt: null,
            }),
        );
    });

    it("rejects pinned=false with a non-null pinnedAt", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(
            updateDoc(doc(db, "channels/pub/messages/m1"), {
                pinned: false,
                pinnedAt: serverTimestamp(),
            }),
        );
    });

    it("allows the message author to pin with a timestamp", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertSucceeds(
            updateDoc(doc(db, "channels/pub/messages/m1"), {
                pinned: true,
                pinnedAt: serverTimestamp(),
            }),
        );
    });

    it("forbids pinning by a non-author who is not the channel creator", async () => {
        const db = testEnv.authenticatedContext(BOB).firestore();
        await assertFails(
            updateDoc(doc(db, "channels/pub/messages/m1"), {
                pinned: true,
                pinnedAt: serverTimestamp(),
            }),
        );
    });
});

describe("channels archived flag", () => {
    beforeEach(async () => {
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
        });
    });

    it("allows the creator to archive the channel", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertSucceeds(
            updateDoc(doc(db, "channels", "pub"), { archived: true }),
        );
    });

    it("forbids a non-creator member from archiving the channel", async () => {
        const db = testEnv.authenticatedContext(BOB).firestore();
        await assertFails(
            updateDoc(doc(db, "channels", "pub"), { archived: true }),
        );
    });
});

describe("default deny", () => {
    it("denies access to an unknown collection", async () => {
        const db = testEnv.authenticatedContext(ALICE).firestore();
        await assertFails(getDoc(doc(db, "foo/bar")));
    });
});
