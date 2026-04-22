import { test, expect } from "@playwright/test";
import { ChatPage } from "../pages/ChatPage";
import { uniqueChannelName, uniqueMessageText } from "../fixtures/factories";

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// prefers-reduced-motion でもアニメーションが一旦 highlight 色を付けるので
// toHaveClass(/message--highlight/) で判定できる。
const HIGHLIGHT_CLASS_RE = /(^|\s)message--highlight($|\s)/;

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

    test("ピン留めパネルのメッセージをクリックすると対象へスクロールしてハイライトする", async ({
        page,
    }) => {
        const chat = new ChatPage(page);
        await chat.goto();
        const channel = uniqueChannelName("pin-jump");
        await chat.createChannel(channel);
        await chat.openChannel(channel);

        // ピン留めするターゲットを最初に送り、その後しばらく普通のメッセージを重ねて
        // 既定のビューポートでは対象が上方に押し出されるようにする。
        const target = uniqueMessageText("pin-target");
        await chat.sendMessage(target);
        await chat.messageByText(target).pin();

        const fillerCount = 10;
        for (let i = 0; i < fillerCount; i++) {
            await chat.sendMessage(uniqueMessageText(`filler-${i}`));
        }

        const panel = await chat.openPinnedPanel();
        const snippet = escapeRegExp(target.slice(0, 10));
        const navigateButton = panel.getByRole("button", {
            name: new RegExp(`メッセージに移動.*${snippet}`),
        });
        await expect(navigateButton).toBeVisible();
        await navigateButton.click();

        // クリックで panel は閉じる。
        await expect(panel).toBeHidden();

        const targetMessage = chat.messageByText(target);
        // ハイライトクラスが付与される (2s で消えるのでタイミング内に確認する)。
        await expect(targetMessage.root).toHaveClass(HIGHLIGHT_CLASS_RE, {
            timeout: 2_000,
        });
        // ビューポートに入っていること (scrollIntoView が実際に動いた確認)。
        await expect(targetMessage.root).toBeInViewport();
    });
});
