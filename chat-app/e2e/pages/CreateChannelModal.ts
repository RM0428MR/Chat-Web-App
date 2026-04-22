import type { Page, Locator } from "@playwright/test";
import { expect } from "@playwright/test";

/**
 * チャンネル作成モーダル用 Page Object。
 * ダイアログを自身のスコープに限定し、`保存` 等の同名ボタンと衝突しないようにする。
 */
export class CreateChannelModal {
    readonly page: Page;
    readonly dialog: Locator;
    readonly nameInput: Locator;
    readonly descriptionInput: Locator;
    readonly publicCheckbox: Locator;
    readonly submitButton: Locator;
    readonly cancelButton: Locator;
    readonly errorMessage: Locator;

    constructor(page: Page) {
        this.page = page;
        this.dialog = page.getByRole("dialog", { name: "チャンネルを作成" });
        this.nameInput = this.dialog.getByLabel("チャンネル名");
        this.descriptionInput = this.dialog.getByLabel(/説明/);
        this.publicCheckbox = this.dialog.getByRole("checkbox", {
            name: /公開チャンネル/,
        });
        this.submitButton = this.dialog.getByRole("button", {
            name: /^(作成|作成中)/,
        });
        this.cancelButton = this.dialog.getByRole("button", {
            name: "キャンセル",
        });
        this.errorMessage = this.dialog.locator(".modalError");
    }

    async fillAndSubmit({
        name,
        description,
        isPublic = true,
    }: {
        name: string;
        description?: string;
        isPublic?: boolean;
    }) {
        await expect(this.dialog).toBeVisible();
        await this.nameInput.fill(name);
        if (description) await this.descriptionInput.fill(description);
        if (!isPublic) {
            // 既定 true のため、private を作るときだけ toggle。
            await this.publicCheckbox.uncheck();
        }
        await expect(this.submitButton).toBeEnabled();
        await this.submitButton.click();
        // submit 成功時はモーダルが閉じる。失敗時は errorMessage にとどまる。
        await expect(this.dialog).toBeHidden();
    }
}
