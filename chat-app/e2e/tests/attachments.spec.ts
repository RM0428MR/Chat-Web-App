import { test, expect } from "@playwright/test";
import { ChatPage } from "../pages/ChatPage";
import {
    onePixelPngBuffer,
    uniqueChannelName,
    uniqueMessageText,
} from "../fixtures/factories";

// 画像添付アップロード: ファイル選択 → プレビュー → 送信 → メッセージに添付が表示される。
test.describe("attachments", () => {
    // 添付関連は preview/lightbox/storage upload と Firestore listener が
    // 連鎖して描画されるため、他 spec で累積した大量チャンネル/メッセージ/
    // ファイルを抱えたまま実行すると初回 hydration コストが膨らみ、
    // デフォルトの 60s では足りないケースが出る。spec レベルで余裕を持たせる。
    // また、 lightbox / preview の DOM 描画は累積 emulator state 起因の単発 flake が
    // 残るため retries も 2 まで許容する (実行は workers=1 なので並列衝突なし)。
    test.describe.configure({ timeout: 120_000, retries: 2 });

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

        // プレビューのチップが左上に貼り付いていないことを検証する。
        // (`.chatFilePreview` に justify-content: center が効いていれば、
        //  単一ファイル時は strip の中央に来る。回帰で `flex-start` に
        //  戻った場合、item の中心は strip の中心から大きくずれる)
        const previewStrip = page.locator(".chatFilePreview");
        const previewItem = page.locator(".chatFilePreviewItem").first();
        const stripBox = await previewStrip.boundingBox();
        const itemBox = await previewItem.boundingBox();
        if (!stripBox || !itemBox) throw new Error("preview box not measurable");
        const stripCenter = stripBox.x + stripBox.width / 2;
        const itemCenter = itemBox.x + itemBox.width / 2;
        // 100px の寛容幅: padding や gap のばらつきを許容しつつ、
        // 左上固定 (中心差が strip 幅 / 2 以上) を明確に落とせる閾値。
        expect(Math.abs(itemCenter - stripCenter)).toBeLessThan(100);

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

    test("画像ライトボックスはビューポート中央に表示される", async ({
        page,
    }) => {
        const chat = new ChatPage(page);
        await chat.goto();
        const channel = uniqueChannelName("lightbox-center");
        await chat.createChannel(channel);
        await chat.openChannel(channel);

        const caption = uniqueMessageText("lightbox-center");
        await expect(chat.messageInput).toBeEnabled();
        await chat.messageInput.fill(caption);
        await page.locator('input[type="file"]').setInputFiles({
            name: "center.png",
            mimeType: "image/png",
            buffer: onePixelPngBuffer(),
        });
        await expect(
            page.getByRole("button", { name: /center\.png\s*を削除/ }),
        ).toBeVisible();
        await expect(chat.sendButton).toBeEnabled();
        await chat.sendButton.click();

        const message = chat.messageByText(caption);
        await expect(message.root).toBeVisible({ timeout: 15_000 });

        // ライトボックスを開き、dialog の中心がビューポート中心にほぼ一致することを
        // 確認する。`index.scss` の `* { margin: 0 }` が UA default の
        // `dialog { margin: auto }` を殺して左上に張り付いていた回帰を防ぐ。
        await message.root
            .getByRole("button", { name: /center\.png.*拡大表示/ })
            .click();
        const dialog = page.getByRole("dialog", { name: "画像プレビュー" });
        await expect(dialog).toBeVisible();

        const dialogBox = await dialog.boundingBox();
        const viewport = page.viewportSize();
        if (!dialogBox || !viewport) {
            throw new Error("dialog / viewport not measurable");
        }
        const dialogCenterX = dialogBox.x + dialogBox.width / 2;
        const dialogCenterY = dialogBox.y + dialogBox.height / 2;
        const viewportCenterX = viewport.width / 2;
        const viewportCenterY = viewport.height / 2;
        // 左上張り付き (= margin auto が効いてない) の回帰では中心差が
        // dialog 半径以上になるため、緩めの 80px でも確実に落とせる。
        expect(Math.abs(dialogCenterX - viewportCenterX)).toBeLessThan(80);
        expect(Math.abs(dialogCenterY - viewportCenterY)).toBeLessThan(80);
    });
});
