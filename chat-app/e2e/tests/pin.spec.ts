import { test, expect } from "@playwright/test";
import { ChatPage } from "../pages/ChatPage";
import { uniqueChannelName, uniqueMessageText } from "../fixtures/factories";

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ピン留め: メッセージをピン → ヘッダーのピン留めパネルに表示 → 解除で消える。
test.describe("pinned messages", () => {
    test("メッセージをピン留め → パネルから参照 → 解除できる", async ({
        page,
    }) => {
        const chat = new ChatPage(page);
        await chat.goto();
        const channel = uniqueChannelName("pin");
        await chat.createChannel(channel);
        await chat.openChannel(channel);

        const text = uniqueMessageText("pin-target");
        await chat.sendMessage(text);

        const message = chat.messageByText(text);
        await message.pin();

        // uniqueMessageText は "[slug] ..." 形式なので、正規表現メタ文字をエスケープしてから使う。
        const snippet = escapeRegExp(text.slice(0, 10));
        const panel = await chat.openPinnedPanel();
        await expect(
            panel.getByRole("button", {
                name: new RegExp(`メッセージに移動.*${snippet}`),
            }),
        ).toBeVisible();

        // パネル内の「ピン留めを解除」ボタンでピンを外す。
        await panel.getByRole("button", { name: "ピン留めを解除" }).click();
        await expect(
            panel.getByRole("button", {
                name: new RegExp(`メッセージに移動.*${snippet}`),
            }),
        ).toHaveCount(0);
    });
});
