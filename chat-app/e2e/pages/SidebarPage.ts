import type { Page, Locator } from "@playwright/test";
import { expect } from "@playwright/test";

/**
 * サイドバー (チャンネル一覧 / DM 一覧 / アカウント操作) の Page Object。
 * aria-label / role を基本セレクタにし、CSS class に依存した探索はしない。
 */
export class SidebarPage {
    readonly page: Page;
    readonly nav: Locator;
    readonly addChannelButton: Locator;
    readonly addDmButton: Locator;
    readonly logoutButton: Locator;
    readonly settingsButton: Locator;
    readonly themeToggleButton: Locator;

    constructor(page: Page) {
        this.page = page;
        this.nav = page.getByRole("navigation", { name: "チャンネル一覧" });
        this.addChannelButton = this.nav.getByRole("button", {
            name: "チャンネルを作成",
        });
        this.addDmButton = this.nav.getByRole("button", { name: "DM を作成" });
        this.logoutButton = this.nav.getByRole("button", { name: "ログアウト" });
        this.settingsButton = this.nav.getByRole("button", { name: "設定" });
        this.themeToggleButton = this.nav.getByRole("button", {
            name: /テーマに切替/,
        });
    }

    /**
     * チャンネル一覧のチャンネル項目ボタン。
     * 未読バッジが付くと accessible name に「未読」が追加されるため regex マッチで吸収する。
     */
    channelButton(name: string) {
        return this.nav
            .getByRole("button", { name: new RegExp(name, "i") })
            .first();
    }

    channelSettingsButton(channelName: string) {
        // settings は各チャンネル行 (li) の中にあるので、li にまず絞ってから `チャンネル設定` を引く。
        return this.nav
            .locator("li")
            .filter({
                has: this.page.getByRole("button", {
                    name: new RegExp(channelName, "i"),
                }),
            })
            .getByRole("button", { name: "チャンネル設定" });
    }

    async openChannel(name: string) {
        await this.channelButton(name).click();
    }

    async openChannelSettings(name: string) {
        await this.channelSettingsButton(name).click();
        await expect(
            this.page.getByRole("dialog", { name: "チャンネル設定" }),
        ).toBeVisible();
    }

    async openCreateChannel() {
        await this.addChannelButton.click();
        await expect(
            this.page.getByRole("dialog", { name: "チャンネルを作成" }),
        ).toBeVisible();
    }

    async openCreateDm() {
        await this.addDmButton.click();
        await expect(
            this.page.getByRole("dialog", { name: "ダイレクトメッセージ" }),
        ).toBeVisible();
    }

    async logout() {
        await this.logoutButton.click();
    }

    async openSettings() {
        await this.settingsButton.click();
    }
}
