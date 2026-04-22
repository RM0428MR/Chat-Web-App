import type { Page, Locator } from "@playwright/test";

export class LoginPage {
    readonly page: Page;
    readonly loginButton: Locator;
    readonly errorMessage: Locator;

    constructor(page: Page) {
        this.page = page;
        this.loginButton = page.getByRole("button", {
            name: /Google.*ログイン/,
        });
        this.errorMessage = page.getByRole("alert");
    }

    async goto() {
        await this.page.goto("/login");
    }
}
