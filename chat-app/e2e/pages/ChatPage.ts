import type { Page, Locator } from "@playwright/test";
import { expect } from "@playwright/test";

/**
 * チャット画面の Page Object。
 * 選択には aria-label / role を優先し、data-testid は最終手段。
 * 設計書 07_test_strategy.md の方針に揃えている。
 */
export class ChatPage {
    readonly page: Page;
    readonly addChannelButton: Locator;
    readonly messageInput: Locator;
    readonly sendButton: Locator;
    readonly messageList: Locator;

    constructor(page: Page) {
        this.page = page;
        this.addChannelButton = page.getByRole("button", {
            name: "チャンネルを作成",
        });
        this.messageInput = page.locator("#message-input");
        this.sendButton = page.getByRole("button", { name: "送信" });
        this.messageList = page.getByRole("log", { name: "メッセージ一覧" });
    }

    async goto() {
        await this.page.goto("/");
    }

    async createChannel(name: string) {
        await this.addChannelButton.click();
        const dialog = this.page.getByRole("dialog");
        await expect(dialog).toBeVisible();
        await dialog.getByRole("textbox").first().fill(name);
        await dialog.getByRole("button", { name: /作成|保存/ }).click();
        await expect(dialog).toBeHidden();
    }

    async openChannel(name: string) {
        // チャンネル行は button 要素 (accessible name に未読バッジなども含まれる)。
        await this.page
            .getByRole("navigation", { name: "チャンネル一覧" })
            .getByRole("button", { name: new RegExp(name, "i") })
            .first()
            .click();
        // useDraft が channelId 変更を拾って localStorage からハイドレートし直す。
        // この再初期化中に fill するとテキストが上書きされるため、placeholder が
        // 新チャンネル名に切り替わる (= ハイドレーション完了) まで待ってから入力する。
        await expect(this.messageInput).toHaveAttribute(
            "placeholder",
            new RegExp(`#${name}`),
        );
    }

    async sendMessage(text: string) {
        await this.messageInput.fill(text);
        // canSend は inputText.trim() 非空で true になる。React の state 反映を待つ。
        await expect(this.sendButton).toBeEnabled();
        await this.sendButton.click();
        await expect(this.messageInput).toHaveValue("");
    }

    messageByText(text: string) {
        return this.messageList.getByText(text, { exact: false }).first();
    }
}
