import { test, expect } from "@playwright/test";

// 認証不要の最小 smoke test。未ログインなら /login に落ちる AuthGuard の導線を検証する。
test.use({ storageState: { cookies: [], origins: [] } });

test("未ログイン時はログイン画面にリダイレクトする", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await expect(
        page.getByRole("button", { name: /Google.*ログイン/ }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Chat" })).toBeVisible();
});
