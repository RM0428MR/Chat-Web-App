import { test, expect } from "@playwright/test";
import { ChatPage } from "../pages/ChatPage";
import {
    onePixelPngBuffer,
    uniqueChannelName,
    uniqueMessageText,
} from "../fixtures/factories";

// 画像添付アップロード: ファイル選択 → プレビュー → 送信 → メッセージに添付が表示される。
test.describe("attachments", () => {
    test("PNG 画像を添付して送信でき、メッセージに表示される", async ({
        page,
    }) => {
        const chat = new ChatPage(page);
        await chat.goto();
        const channel = uniqueChannelName("attach");
        await chat.createChannel(channel);
        await chat.openChannel(channel);

        // 入力欄に先にキャプションを入れてから添付する。
        // 逆順にすると setInputFiles → onChange → setPendingFiles の反映前後で
        // fill が React の再 render と race し、pendingFiles が 0 に戻る挙動が
        // Chromium で稀に起きるため、確実に canSend が常に true になる順序にする。
        const caption = uniqueMessageText("attach");
        await expect(chat.messageInput).toBeEnabled();
        await chat.messageInput.fill(caption);
        await expect(chat.messageInput).toHaveValue(caption);

        // 添付ボタンは裏で file input に繋がるので、input[type=file] に直接 setInputFiles する。
        const fileInput = page.locator('input[type="file"]');
        await fileInput.setInputFiles({
            name: "one-pixel.png",
            mimeType: "image/png",
            buffer: onePixelPngBuffer(),
        });

        // プレビューに削除ボタンが出るまで待つ (useFileUpload が preview URL を作る)。
        // aria-label は "one-pixel.pngを削除" (空白なし)。
        await expect(
            page.getByRole("button", { name: /one-pixel\.png\s*を削除/ }),
        ).toBeVisible();

        await expect(chat.sendButton).toBeEnabled();
        await chat.sendButton.click();

        // 送信後: キャプションを含むメッセージ article が出現し、添付の拡大ボタンも現れる。
        const message = chat.messageByText(caption);
        await expect(message.root).toBeVisible({ timeout: 15_000 });
        await expect(
            message.root.getByRole("button", {
                name: /one-pixel\.png.*拡大表示/,
            }),
        ).toBeVisible();

        // ダウンロードボタンは aria-label `${name} をダウンロード` を持つ。
        // クリック時に:
        //  (1) ブラウザの download イベントが発火すること (= a[download] 経由の保存)
        //  (2) 新規タブが開かないこと (別タブで開く旧フォールバックの回帰ガード)
        const downloadButton = message.root.getByRole("button", {
            name: /one-pixel\.png\s*をダウンロード/,
        });
        await expect(downloadButton).toBeEnabled();

        const newPages: import("@playwright/test").Page[] = [];
        const context = page.context();
        const trackNewPage = (p: import("@playwright/test").Page) => {
            newPages.push(p);
        };
        context.on("page", trackNewPage);

        const [download] = await Promise.all([
            page.waitForEvent("download", { timeout: 15_000 }),
            downloadButton.click(),
        ]);

        context.off("page", trackNewPage);
        expect(newPages).toHaveLength(0);
        expect(download.suggestedFilename()).toBe("one-pixel.png");
    });
});
