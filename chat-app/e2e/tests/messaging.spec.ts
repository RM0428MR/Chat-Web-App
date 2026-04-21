import { test, expect } from "@playwright/test";
import { ChatPage } from "../pages/ChatPage";

// 設計書 07_test_strategy.md の 3 シナリオ: ログイン → チャンネル作成 → 送信 → リアクション。
// Page Object 経由で操作し、Critical Path の UI 通し動作のみを検証する。

test.describe("messaging critical path", () => {
    test("ログイン済みユーザーがチャンネルを作成してメッセージを送信できる", async ({
        page,
    }) => {
        const chat = new ChatPage(page);
        await chat.goto();

        const channelName = `e2e-channel-${Date.now()}`;
        await chat.createChannel(channelName);
        await chat.openChannel(channelName);

        const messageText = `Hello from Playwright ${Date.now()}`;
        await chat.sendMessage(messageText);

        await expect(chat.messageByText(messageText)).toBeVisible();
    });

    test("送信したメッセージにリアクションを追加できる", async ({ page }) => {
        const chat = new ChatPage(page);
        await chat.goto();

        const channelName = `e2e-reaction-${Date.now()}`;
        await chat.createChannel(channelName);
        await chat.openChannel(channelName);

        const messageText = `Reaction target ${Date.now()}`;
        await chat.sendMessage(messageText);

        const message = chat.messageByText(messageText);
        await expect(message).toBeVisible();
        // メッセージ上にホバーしてアクションを露出させる。
        await message.hover();

        await page
            .getByRole("button", { name: /リアクション|絵文字/ })
            .first()
            .click();

        // 絵文字ピッカーから 👍 を選択。
        await page
            .getByRole("button", { name: /👍|thumbs/i })
            .first()
            .click();

        // 追加後、カウント 1 のリアクションバッジが出ること。
        await expect(page.getByRole("button", { name: /👍.*1/ })).toBeVisible();
    });
});
