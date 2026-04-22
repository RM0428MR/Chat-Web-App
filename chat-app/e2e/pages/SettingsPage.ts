import type { Page, Locator } from "@playwright/test";

/**
 * 設定画面 (/settings) の Page Object。
 * 表示名更新・テーマ変更・ログアウトを操作する。
 */
export class SettingsPage {
    readonly page: Page;
    readonly backButton: Locator;
    readonly displayNameInput: Locator;
    readonly displayNameSaveButton: Locator;
    readonly themeSelect: Locator;
    readonly signOutButton: Locator;

    constructor(page: Page) {
        this.page = page;
        this.backButton = page.getByRole("button", { name: "戻る" });
        this.displayNameInput = page.getByLabel("表示名");
        this.displayNameSaveButton = page
            .locator("form")
            .filter({ has: this.displayNameInput })
            .getByRole("button", { name: /^(保存|保存中)/ });
        this.themeSelect = page.getByLabel("テーマ");
        this.signOutButton = page.getByRole("button", { name: "ログアウト" });
    }

    async goto() {
        await this.page.goto("/settings");
    }

    async saveDisplayName(name: string) {
        await this.displayNameInput.fill(name);
        await this.displayNameSaveButton.click();
    }
}
