import type { Page } from "@playwright/test";

// Firebase Auth Emulator の popup ハンドラを操作して Google ログインを成立させる。
// 本物の Google OAuth は E2E では使わず、Emulator のテスト用サインインフォームを叩く。
// firebase-tools のバージョンで DOM が揺れるため、複数の候補セレクタを順に試す。

export type TestUser = {
    displayName: string;
    email: string;
    photoUrl?: string;
};

const DEFAULT_TEST_USER: TestUser = {
    displayName: "Alice Tester",
    email: "alice@example.com",
    photoUrl: "https://example.com/alice.png",
};

const fillFirstAvailable = async (
    page: Page,
    value: string,
    selectors: readonly string[],
) => {
    for (const selector of selectors) {
        const locator = page.locator(selector).first();
        if (await locator.count()) {
            await locator.fill(value);
            return;
        }
    }
    // デバッグ支援: popup の body だけを dump して selector 不整合を見えるようにする。
    const bodyHtml = await page.evaluate(() => document.body.outerHTML);
    throw new Error(
        `Auth Emulator popup: 入力欄が見つかりませんでした (candidates: ${selectors.join(", ")}).\n` +
            `--- popup BODY (先頭 3000 文字) ---\n${bodyHtml.slice(0, 3000)}`,
    );
};

const clickFirstAvailable = async (
    page: Page,
    selectors: readonly string[],
) => {
    for (const selector of selectors) {
        const locator = page.locator(selector).first();
        if (await locator.count()) {
            await locator.click();
            return;
        }
    }
    throw new Error(
        `Auth Emulator popup: ボタンが見つかりませんでした (candidates: ${selectors.join(", ")})`,
    );
};

/**
 * ログイン画面で「Google でログイン」を押し、立ち上がった Auth Emulator popup に
 * テストユーザーの情報を流し込んでサインインを成立させる。
 * 戻り値は作成されたテストユーザー (後続の assertion 用)。
 */
export const signInViaEmulatorPopup = async (
    page: Page,
    user: TestUser = DEFAULT_TEST_USER,
): Promise<TestUser> => {
    // 診断用ログ: popup が飛ばずに redirect に倒れていないかを確認する。
    page.on("console", (msg) => {
        if (msg.type() === "error" || msg.type() === "warning") {
            console.log(`[browser ${msg.type()}]`, msg.text());
        }
    });
    page.on("pageerror", (err) => console.log("[browser pageerror]", err.message));

    const popupPromise = page.waitForEvent("popup", { timeout: 15_000 });
    await page.getByRole("button", { name: /Google.*ログイン/ }).click();

    const popup = await popupPromise.catch(async (err) => {
        const url = page.url();
        throw new Error(
            `Auth Emulator popup が開きませんでした (current url: ${url}). ` +
                `原因: signInWithPopup が redirect にフォールバックした可能性があります。 元エラー: ${err instanceof Error ? err.message : String(err)}`,
        );
    });

    await popup.waitForLoadState("domcontentloaded");

    // Firebase Auth Emulator の sign-in 画面レンダリングを待ってから操作する。
    // タイトル文字列 "Sign-in with Google.com" が出るまで待機することで、
    // 早すぎる操作による flaky を避ける。
    await popup
        .getByText(/sign-?in with Google/i)
        .first()
        .waitFor({ timeout: 10_000 })
        .catch(async () => {
            const html = await popup.content();
            throw new Error(
                `Auth Emulator popup: sign-in ヘッダが見つかりません。 popup URL: ${popup.url()} \n--- popup HTML (先頭 1500 文字) ---\n${html.slice(0, 1500)}`,
            );
        });

    // 既存アカウントが無ければ "Add new account" を押して作成フォームへ遷移する。
    // firebase-tools 15.x の実装では #add-account-button が使われる。
    for (const selector of [
        "#add-account-button",
        "button:has-text('Add new account')",
    ]) {
        const locator = popup.locator(selector).first();
        if (await locator.count()) {
            await locator.click();
            break;
        }
    }

    await fillFirstAvailable(popup, user.email, [
        "#email-input",
        "input[type='email']",
        "input[name='email']",
    ]);

    await fillFirstAvailable(popup, user.displayName, [
        "#display-name-input",
        "#display-name",
        "input[name='displayName']",
    ]);

    if (user.photoUrl) {
        // photo url 入力は存在しないバージョンもあるのでベストエフォート。
        for (const selector of [
            "#profile-photo-input",
            "#photo-url-input",
            "input[name='photoUrl']",
        ]) {
            const locator = popup.locator(selector).first();
            if (await locator.count()) {
                await locator.fill(user.photoUrl);
                break;
            }
        }
    }

    // firebase-tools 15.x では送信ボタンは #sign-in で、"Sign in with Google.com" 表記。
    await clickFirstAvailable(popup, [
        "#sign-in",
        "button:has-text('Sign in with Google.com')",
        "button:has-text('Sign in')",
        "button[type='submit']",
    ]);

    // popup は Firebase 側で自動クローズされる。念のため到達を待つ。
    await popup.waitForEvent("close", { timeout: 10_000 }).catch(() => {
        /* 既に閉じていれば無視 */
    });

    return user;
};
