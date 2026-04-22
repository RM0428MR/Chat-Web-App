import { test, expect } from "@playwright/test";
import { ChatPage } from "../pages/ChatPage";
import { CreateDMModal } from "../pages/CreateDMModal";
import { AUTH_STATE, BOB } from "../fixtures/users";
import { uniqueMessageText } from "../fixtures/factories";

// DM のクリティカルパス:
// 1. Alice が Bob との DM を作成
// 2. Alice が DM にメッセージを送る
// 3. Bob を別 context で立ち上げ、同じ DM を開いてメッセージを確認
test.describe("direct messages", () => {
    test("Alice が Bob と DM を作成し、Bob 側でメッセージが見える", async ({
        browser,
        page,
    }) => {
        // --- Alice 側 ---
        const aliceChat = new ChatPage(page);
        await aliceChat.goto();
        await aliceChat.sidebar.openCreateDm();
        await new CreateDMModal(page).createDmWith(BOB.displayName);

        // DM 遷移後は URL が /channels/:id になっている。
        await expect(page).toHaveURL(/\/channels\/.+/);
        const dmUrl = page.url();
        const message = uniqueMessageText("dm");
        await expect(aliceChat.messageInput).toBeEnabled();
        await aliceChat.sendMessage(message);
        await expect(aliceChat.messageByText(message).root).toBeVisible();

        // --- Bob 側 (別 context) ---
        const bobContext = await browser.newContext({
            storageState: AUTH_STATE.bob,
        });
        try {
            const bobPage = await bobContext.newPage();
            // 同じ DM ID の URL に直接遷移して、Bob からメッセージが見えることを確認する。
            await bobPage.goto(dmUrl);
            await expect(
                bobPage.getByRole("navigation", { name: "チャンネル一覧" }),
            ).toBeVisible();

            const bobMessageList = bobPage.getByRole("log", {
                name: "メッセージ一覧",
            });
            await expect(bobMessageList.getByText(message)).toBeVisible({
                timeout: 10_000,
            });
        } finally {
            await bobContext.close();
        }
    });
});
