import { test, expect } from "@playwright/test";
import { SettingsPage } from "../pages/SettingsPage";
import { ChatPage } from "../pages/ChatPage";

// 設定画面: 表示名の更新 → サイドバーに反映。テーマ切替 → html[data-theme] が変わる。
test.describe("settings page", () => {
    test("表示名を更新するとサイドバーに反映される", async ({ page }) => {
        const settings = new SettingsPage(page);
        await settings.goto();

        const renamed = `Alice ${Date.now().toString().slice(-5)}`;
        await settings.saveDisplayName(renamed);

        // 成功トーストが出る。
        await expect(
            page.getByRole("status").getByText("表示名を更新しました"),
        ).toBeVisible();

        // ホームに戻るとサイドバーの表示名 (h3) も更新されている。
        // Settings 画面の戻るボタンは navigate(-1) を呼ぶが、テストが /settings に直接
        // goto しているケースでは履歴が空なので `/` に明示的に遷移して確認する。
        await page.goto("/");
        const chat = new ChatPage(page);
        await expect(chat.sidebar.nav).toBeVisible();
        await expect(chat.sidebar.nav.getByRole("heading", { level: 3 })).toHaveText(
            renamed,
        );
    });

    test("テーマ select を切り替えると data-theme 属性が変わる", async ({
        page,
    }) => {
        const settings = new SettingsPage(page);
        await settings.goto();

        const html = page.locator("html");
        // Playwright の既定 colorScheme は light のため初期値は notebook。
        // 黒板 ↔ ノート を往復させて data-theme が連動することを確認する。
        await expect(html).toHaveAttribute("data-theme", /notebook|chalkboard/);

        await settings.themeSelect.selectOption("dark");
        await expect(html).toHaveAttribute("data-theme", "chalkboard");

        await settings.themeSelect.selectOption("light");
        await expect(html).toHaveAttribute("data-theme", "notebook");
    });
});
