import { test, expect } from "@playwright/test";
import { ChatPage } from "../pages/ChatPage";
import { uniqueChannelName, uniqueMessageText } from "../fixtures/factories";

// Critical Path: 送信 → リアクション → 編集 → 削除 を 1 つのチャンネル上で通す。
test.describe("messaging core", () => {
    test("チャンネル作成からメッセージ送信まで一通り動く", async ({ page }) => {
        const chat = new ChatPage(page);
        await chat.goto();

        const channel = uniqueChannelName("messaging");
        await chat.createChannel(channel);
        await chat.openChannel(channel);

        const text = uniqueMessageText("hello");
        await chat.sendMessage(text);

        await expect(chat.messageByText(text).root).toBeVisible();
    });

    test("送信メッセージに 👍 リアクションが追加できる", async ({ page }) => {
        const chat = new ChatPage(page);
        await chat.goto();
        const channel = uniqueChannelName("reaction");
        await chat.createChannel(channel);
        await chat.openChannel(channel);

        const text = uniqueMessageText("react");
        await chat.sendMessage(text);

        const message = chat.messageByText(text);
        await expect(message.root).toBeVisible();
        await message.addReaction("👍");

        // カウントバッジがメッセージ article 内に 1 件で表示される。
        await expect(message.reactionChip("👍")).toBeVisible();
        await expect(message.reactionChip("👍")).toHaveText(/1/);
    });

    test("自分のメッセージを編集できる (edited 表示が付く)", async ({ page }) => {
        const chat = new ChatPage(page);
        await chat.goto();
        const channel = uniqueChannelName("edit");
        await chat.createChannel(channel);
        await chat.openChannel(channel);

        const original = uniqueMessageText("edit-src");
        await chat.sendMessage(original);

        const message = chat.messageByText(original);
        await expect(message.root).toBeVisible();
        await message.beginEdit();
        const updated = `${original} (edited)`;
        await message.saveEdit(updated);

        await expect(chat.messageByText(updated).root).toBeVisible();
        // `(編集済み)` 表示が付くこと。
        await expect(chat.messageByText(updated).root).toContainText(
            /編集済み/,
        );
    });

    test("自分のメッセージを論理削除できる", async ({ page }) => {
        const chat = new ChatPage(page);
        await chat.goto();
        const channel = uniqueChannelName("delete-msg");
        await chat.createChannel(channel);
        await chat.openChannel(channel);

        const text = uniqueMessageText("delete-target");
        await chat.sendMessage(text);

        const message = chat.messageByText(text);
        await expect(message.root).toBeVisible();
        await message.delete();

        // 論理削除成立後、Chat.tsx 側で deleted=true の message は displayMessages から除外されるため
        // article ごと DOM から消える (ChatMessage.tsx の `if (doc.deleted) return null` も効いている)。
        await expect(chat.messageByText(text).root).toHaveCount(0);
    });
});
