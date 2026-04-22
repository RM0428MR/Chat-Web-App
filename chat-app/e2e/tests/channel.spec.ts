import { test, expect } from "@playwright/test";
import { ChatPage } from "../pages/ChatPage";
import { ChannelSettingsModal } from "../pages/ChannelSettingsModal";
import { uniqueChannelName } from "../fixtures/factories";

// チャンネル CRUD: 公開/非公開作成 → リネーム → 削除。
// 各テストで一意な名前を使い、Firestore を全 reset せずに分離を保つ。
test.describe("channel CRUD", () => {
    test("公開チャンネルを作成し、サイドバーに表示される", async ({ page }) => {
        const chat = new ChatPage(page);
        await chat.goto();

        const name = uniqueChannelName("public");
        await chat.createChannel(name, { description: "公開チャンネルの例" });

        await expect(chat.sidebar.channelButton(name)).toBeVisible();
        await chat.openChannel(name);
        await expect(chat.messageInput).toHaveAttribute(
            "placeholder",
            new RegExp(`#${name}`),
        );
    });

    test("非公開チャンネルを作成できる", async ({ page }) => {
        const chat = new ChatPage(page);
        await chat.goto();

        const name = uniqueChannelName("private");
        await chat.createChannel(name, { isPublic: false });

        await expect(chat.sidebar.channelButton(name)).toBeVisible();
    });

    test("空名では作成ボタンが無効のまま", async ({ page }) => {
        const chat = new ChatPage(page);
        await chat.goto();

        await chat.sidebar.openCreateChannel();
        await expect(chat.createChannelModal.submitButton).toBeDisabled();
        await chat.createChannelModal.nameInput.fill("   ");
        // 空白のみでもバリデーション結果として disabled を維持する。
        await expect(chat.createChannelModal.submitButton).toBeDisabled();
        await chat.createChannelModal.cancelButton.click();
        await expect(chat.createChannelModal.dialog).toBeHidden();
    });

    test("既存チャンネルをリネームでき、サイドバーに反映される", async ({
        page,
    }) => {
        const chat = new ChatPage(page);
        await chat.goto();
        const original = uniqueChannelName("rename-src");
        await chat.createChannel(original);
        await chat.openChannel(original);

        await chat.sidebar.openChannelSettings(original);
        const settings = new ChannelSettingsModal(page);
        const renamed = uniqueChannelName("rename-dst");
        await settings.rename(renamed);

        await expect(chat.sidebar.channelButton(renamed)).toBeVisible();
        await expect(chat.sidebar.channelButton(original)).toHaveCount(0);
    });

    test("作成者はチャンネルを削除でき、サイドバーから消える", async ({
        page,
    }) => {
        const chat = new ChatPage(page);
        await chat.goto();
        const name = uniqueChannelName("delete");
        await chat.createChannel(name);
        await chat.openChannel(name);

        await chat.sidebar.openChannelSettings(name);
        const settings = new ChannelSettingsModal(page);
        await settings.deleteChannel();

        await expect(chat.sidebar.channelButton(name)).toHaveCount(0);
    });
});
