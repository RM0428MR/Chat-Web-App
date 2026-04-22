import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { ChatPage } from "../pages/ChatPage";
import { uniqueChannelName } from "../fixtures/factories";

// 主要画面の a11y スモーク。WCAG 2.1 AA 相当の rule で重大違反ゼロを維持する。
// 対象: ログイン画面 (未認証)、チャンネル一覧 (認証済み)、チャンネル内チャット画面。
const CRITICAL_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

test.describe("accessibility", () => {
    test("ログイン画面に重大な a11y 違反がない", async ({ browser }) => {
        // Firebase Auth の永続化は IndexedDB を使うため clearCookies では消えない。
        // 未認証状態を作るには storageState を持たない fresh な context を新規生成する。
        const context = await browser.newContext({ storageState: undefined });
        try {
            const page = await context.newPage();
            await page.goto("/login");
            await expect(
                page.getByRole("button", { name: /Google.*ログイン/ }),
            ).toBeVisible();

            const results = await new AxeBuilder({ page })
                .withTags(CRITICAL_TAGS)
                .analyze();
            expect(
                results.violations,
                formatViolations(results.violations),
            ).toEqual([]);
        } finally {
            await context.close();
        }
    });

    test("チャンネル一覧 (/) に重大な a11y 違反がない", async ({ page }) => {
        const chat = new ChatPage(page);
        await chat.goto();
        await expect(chat.sidebar.nav).toBeVisible();

        const results = await new AxeBuilder({ page })
            .withTags(CRITICAL_TAGS)
            .analyze();
        expect(results.violations, formatViolations(results.violations)).toEqual(
            [],
        );
    });

    test("チャンネル内チャット画面に重大な a11y 違反がない", async ({ page }) => {
        const chat = new ChatPage(page);
        await chat.goto();
        const channel = uniqueChannelName("a11y");
        await chat.createChannel(channel);
        await chat.openChannel(channel);

        const results = await new AxeBuilder({ page })
            .withTags(CRITICAL_TAGS)
            .analyze();
        expect(results.violations, formatViolations(results.violations)).toEqual(
            [],
        );
    });
});

type AxeViolation = Awaited<
    ReturnType<InstanceType<typeof AxeBuilder>["analyze"]>
>["violations"][number];

const formatViolations = (violations: AxeViolation[]) => {
    if (violations.length === 0) return undefined;
    return violations
        .map((v) => `- [${v.id}] ${v.help}\n  nodes: ${v.nodes.length}`)
        .join("\n");
};
