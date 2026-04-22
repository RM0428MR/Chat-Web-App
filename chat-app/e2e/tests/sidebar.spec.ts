import { test, expect } from "@playwright/test";
import { ChatPage } from "../pages/ChatPage";

// サイドバー上部とセクション見出しから機能なしの Arrow アイコンを削除した
// (ExpandMoreIcon はクリックハンドラも折りたたみ機能も持っていなかった)。
// 装飾 SVG は aria-hidden だったため a11y ツリーでは検出できず、DOM 上の
// 有無を直接アサートする。
test.describe("sidebar chrome", () => {
    test("ブランド列とチャンネル/DM 見出しに装飾アイコンが生えていない", async ({
        page,
    }) => {
        const chat = new ChatPage(page);
        await chat.goto();
        await expect(chat.sidebar.nav).toBeVisible();

        await expect(chat.sidebar.nav.locator(".sidebarTop svg")).toHaveCount(0);
        await expect(chat.sidebar.nav.locator(".sidebarHeader svg")).toHaveCount(
            0,
        );
    });
});
