import { test as setup, expect } from "@playwright/test";
import { LoginPage } from "../pages/LoginPage";
import { signInViaEmulatorPopup } from "../fixtures/auth";
import { resetEmulators } from "../fixtures/emulator";

// 認証済み storageState をファイルに保存し、以降のテストから再利用する。
// これにより各テストごとに popup ログインを回さなくて済み、CI が安定する。
const AUTH_FILE = "e2e/.auth/user.json";

setup("authenticate via auth emulator popup", async ({ page }) => {
    await resetEmulators();

    const login = new LoginPage(page);
    await login.goto();
    await expect(login.loginButton).toBeVisible();

    await signInViaEmulatorPopup(page);

    // AuthGuard が / にリダイレクトし、ログイン済み UI が出るまで待つ。
    await page.waitForURL(/\/($|channels)/, { timeout: 15_000 });
    await expect(
        page.getByRole("navigation", { name: "チャンネル一覧" }),
    ).toBeVisible();

    // Firebase Auth は IndexedDB に session を保存するため、
    // storageState には必ず indexedDB を含める。これを忘れると後続テストで再ログインが必要になる。
    await page.context().storageState({
        path: AUTH_FILE,
        indexedDB: true,
    });
});
