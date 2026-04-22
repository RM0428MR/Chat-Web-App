import { test, expect } from "@playwright/test";
import { ChatPage } from "../pages/ChatPage";
import { ChannelSettingsModal } from "../pages/ChannelSettingsModal";
import { uniqueChannelName } from "../fixtures/factories";
import { AUTH_STATE } from "../fixtures/users";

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

    // 非作成者が他者のチャンネル設定を開いたとき、編集不可である旨が UI で明示される。
    // 保存ボタン / 削除ボタンはそもそも出さず、入力欄は disabled にする。
    test("他ユーザー作成の公開チャンネルでは設定がリードオンリーで表示される", async ({
        browser,
        page,
    }) => {
        // --- Alice 側: 公開チャンネルを作る ---
        const alice = new ChatPage(page);
        await alice.goto();
        const channel = uniqueChannelName("readonly");
        await alice.createChannel(channel, {
            description: "alice が作った公開チャンネル",
            isPublic: true,
        });
        await expect(alice.sidebar.channelButton(channel)).toBeVisible();

        // --- Bob 側: 同じチャンネルの設定を開く ---
        const bobContext = await browser.newContext({
            storageState: AUTH_STATE.bob,
        });
        try {
            const bobPage = await bobContext.newPage();
            const bob = new ChatPage(bobPage);
            await bob.goto();

            // 公開チャンネルは useChannels の publicQuery 経由で Bob のサイドバーにも出現する。
            await expect(bob.sidebar.channelButton(channel)).toBeVisible({
                timeout: 10_000,
            });

            await bob.sidebar.openChannelSettings(channel);
            const settings = new ChannelSettingsModal(bobPage);
            await expect(settings.readonlyNotice).toBeVisible();
            await expect(settings.readonlyNotice).toHaveText(/編集・削除はできません/);
            await expect(settings.nameInput).toBeDisabled();
            await expect(settings.descriptionInput).toBeDisabled();
            // 保存と削除ボタンは非作成者には提供しない。
            await expect(settings.saveButton).toHaveCount(0);
            await expect(settings.deleteButton).toHaveCount(0);
            // 代わりに「閉じる」ボタンだけが modalActions に並ぶ。
            await expect(settings.closeButton).toBeVisible();
        } finally {
            await bobContext.close();
        }
    });
});
