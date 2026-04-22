import { test as setup, expect } from "@playwright/test";
import type { Browser, Page } from "@playwright/test";
import { LoginPage } from "../pages/LoginPage";
import { signInViaEmulatorPopup, type TestUser } from "../fixtures/auth";
import { resetEmulators } from "../fixtures/emulator";
import { ALICE, AUTH_STATE, BOB } from "../fixtures/users";

// 複数 setup を 1 test にまとめる理由:
// 1. resetEmulators を最初に 1 回だけ実行すれば 2 人分のアカウントを安全に作れる
// 2. setup project は他 spec の依存先で、ここが 2 本に割れると実行順序の制御が複雑になる
// 3. 各ユーザーで context を new して独立した indexedDB を得ることで storageState が混線しない

const CHANNEL_LIST_NAV = "チャンネル一覧";

const signInAndSaveState = async (
    browser: Browser,
    user: TestUser,
    storageStatePath: string,
) => {
    const context = await browser.newContext();
    const page: Page = await context.newPage();

    try {
        const login = new LoginPage(page);
        await login.goto();
        await expect(login.loginButton).toBeVisible();

        await signInViaEmulatorPopup(page, user);

        // AuthGuard が / にリダイレクトし、ログイン済み UI が出るまで待つ。
        await page.waitForURL(/\/($|channels)/, { timeout: 15_000 });
        await expect(
            page.getByRole("navigation", { name: CHANNEL_LIST_NAV }),
        ).toBeVisible();

        // Firebase Auth は IndexedDB に session を保存するため、
        // storageState には必ず indexedDB を含める。
        await context.storageState({
            path: storageStatePath,
            indexedDB: true,
        });
    } finally {
        await context.close();
    }
};

setup("authenticate Alice and Bob via auth emulator popup", async ({
    browser,
}) => {
    // リセット + 2 ユーザー分のポップアップログイン + indexedDB 永続化は
    // デフォルトの 30s では不足しがち。実測 30–45s に収まるため 90s を確保する。
    setup.setTimeout(90_000);

    // setup 段階で必ず emulator を初期化しておく。以降の spec はこの状態から始まる。
    await resetEmulators();

    await signInAndSaveState(browser, ALICE, AUTH_STATE.alice);
    await signInAndSaveState(browser, BOB, AUTH_STATE.bob);
});
