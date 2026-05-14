import type { Page, Locator } from "@playwright/test";
import { expect } from "@playwright/test";

/**
 * チャンネル設定モーダル (リネーム / 削除) の Page Object。
 * 削除は二段階確認 (自身のダイアログ + 入れ子のダイアログ) で処理される。
 */
export class ChannelSettingsModal {
    readonly page: Page;
    readonly dialog: Locator;
    readonly nameInput: Locator;
    readonly descriptionInput: Locator;
    readonly saveButton: Locator;
    readonly cancelButton: Locator;
    readonly closeButton: Locator;
    readonly readonlyNotice: Locator;
    readonly deleteButton: Locator;
    readonly confirmDialog: Locator;
    readonly confirmDeleteButton: Locator;

    constructor(page: Page) {
        this.page = page;
        this.dialog = page.getByRole("dialog", { name: "チャンネル設定" });
        this.nameInput = this.dialog.getByLabel("チャンネル名");
        this.descriptionInput = this.dialog.getByLabel(/説明/);
        this.saveButton = this.dialog.getByRole("button", {
            name: /^(保存|保存中)/,
        });
        this.cancelButton = this.dialog.getByRole("button", {
            name: "キャンセル",
        });
        // 非作成者モードでは保存 / キャンセル の代わりに「閉じる」ボタンが出る。
        // Modal 共通のヘッダー×ボタンも aria-label="閉じる" を持つため、
        // modalActions 内に限定する。
        this.closeButton = this.dialog
            .locator(".modalActions")
            .getByRole("button", { name: "閉じる" });
        this.readonlyNotice = this.dialog.getByTestId(
            "channel-settings-readonly-notice",
        );
        this.deleteButton = this.dialog.getByRole("button", {
            name: "チャンネルを削除",
        });
        this.confirmDialog = page.getByRole("dialog", {
            name: "チャンネルの削除を確認",
        });
        this.confirmDeleteButton = this.confirmDialog.getByRole("button", {
            name: /^(削除する|削除中)/,
        });
    }

    async rename(newName: string) {
        await expect(this.dialog).toBeVisible();
        await this.nameInput.fill(newName);
        await this.saveButton.click();
        await expect(this.dialog).toBeHidden();
    }

    async deleteChannel() {
        await expect(this.dialog).toBeVisible();
        // React 19 + StrictMode 下では `<dialog>` 内の effect が double-invoke
        // されてボタン要素が一瞬 detach/reattach するため、 default の click
        // (visible / enabled / stable wait) では "element was detached" で
        // 落ちることがある。stability チェックを skip する `force: true` で
        // 描画タイミングに依存させない。
        await this.deleteButton.click({ force: true });
        await expect(this.confirmDialog).toBeVisible();
        await this.confirmDeleteButton.click({ force: true });
        // 親ダイアログは onClose() により閉じる。
        await expect(this.dialog).toBeHidden();
    }
}
