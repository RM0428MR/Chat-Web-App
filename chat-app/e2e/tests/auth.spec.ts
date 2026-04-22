import { test, expect } from "@playwright/test";
import { ChatPage } from "../pages/ChatPage";

// 認証系の振る舞い: ログアウト → /login に戻る。storageState は Alice を使う。
test.describe("authentication", () => {
    test("サイドバーのログアウトボタンで /login に戻る", async ({ page }) => {
        const chat = new ChatPage(page);
        await chat.goto();
        await expect(chat.sidebar.nav).toBeVisible();

        await chat.sidebar.logout();

        await expect(page).toHaveURL(/\/login$/);
        await expect(
            page.getByRole("button", { name: /Google.*ログイン/ }),
        ).toBeVisible();
    });

    test("設定画面のログアウトボタンで /login に戻る", async ({ page }) => {
        const chat = new ChatPage(page);
        await chat.goto();
        await chat.sidebar.openSettings();
        await expect(page).toHaveURL(/\/settings$/);

        await page.getByRole("button", { name: "ログアウト" }).click();

        await expect(page).toHaveURL(/\/login$/);
    });
});
