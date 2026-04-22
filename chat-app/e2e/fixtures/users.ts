import type { TestUser } from "./auth";

// E2E で使うテストアカウント。Auth Emulator のダミーアカウントとして振る舞う。
// 同じ uid を再現できる必要はないので email を一意にすれば足りる。
export const ALICE: TestUser = {
    displayName: "Alice Tester",
    email: "alice@example.com",
    photoUrl: "https://example.com/alice.png",
};

export const BOB: TestUser = {
    displayName: "Bob Tester",
    email: "bob@example.com",
    photoUrl: "https://example.com/bob.png",
};

// Playwright の storageState 保存先。chromium project の使い分けで参照する。
export const AUTH_STATE = {
    alice: "e2e/.auth/alice.json",
    bob: "e2e/.auth/bob.json",
} as const;
