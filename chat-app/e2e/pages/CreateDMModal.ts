import type { Page, Locator } from "@playwright/test";
import { expect } from "@playwright/test";

/**
 * DM 作成モーダルの Page Object。
 * ユーザー一覧が publicProfiles で生えてからでないと候補が出ないので、候補クリックの前に
 * 該当ユーザーのボタンが表示されるまで web-first assertion で待つ。
 */
export class CreateDMModal {
    readonly page: Page;
    readonly dialog: Locator;
    readonly searchInput: Locator;
    readonly listbox: Locator;
    readonly submitButton: Locator;
    readonly cancelButton: Locator;

    constructor(page: Page) {
        this.page = page;
        this.dialog = page.getByRole("dialog", { name: "ダイレクトメッセージ" });
        this.searchInput = this.dialog.getByLabel("相手を検索");
        this.listbox = this.dialog.getByRole("listbox", { name: "ユーザー候補" });
        this.submitButton = this.dialog.getByRole("button", {
            name: /^(DM を開始|作成中)/,
        });
        this.cancelButton = this.dialog.getByRole("button", {
            name: "キャンセル",
        });
    }

    candidateButton(displayName: string) {
        return this.listbox.getByRole("button", {
            name: new RegExp(displayName, "i"),
        });
    }

    async createDmWith(displayName: string) {
        await expect(this.dialog).toBeVisible();
        // 相手がユーザー一覧に現れるまで待ち、検索で絞り込んでから選択する。
        const candidate = this.candidateButton(displayName);
        await this.searchInput.fill(displayName);
        await expect(candidate).toBeVisible({ timeout: 10_000 });
        await candidate.click();
        await expect(candidate).toHaveAttribute("aria-pressed", "true");

        await expect(this.submitButton).toBeEnabled();
        await this.submitButton.click();
        await expect(this.dialog).toBeHidden();
    }
}
