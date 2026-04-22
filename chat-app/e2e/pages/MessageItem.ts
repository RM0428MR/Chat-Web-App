import type { Page, Locator } from "@playwright/test";
import { expect } from "@playwright/test";

/**
 * 1 件のメッセージ (article 要素) のアクションを集約する軽量 POM。
 * 編集・削除・ピン留め・リアクションは hover でツールバーを表示してから操作する必要がある。
 */
export class MessageItem {
    readonly page: Page;
    readonly root: Locator;

    constructor(page: Page, root: Locator) {
        this.page = page;
        this.root = root;
    }

    async revealActions() {
        // CSS の `:hover` でアクションボタンが表示される。hover() は常に現在要素に対して発火するので
        // 毎回呼ぶことで再描画後もツールバーを維持する。
        await this.root.hover();
    }

    async addReaction(emoji: string) {
        await this.revealActions();
        await this.root
            .getByRole("button", { name: "リアクションを追加" })
            .click();
        // 絵文字ピッカーは toolbar role で表示される。同名絵文字ボタンの exact match を当てる。
        const picker = this.page.getByRole("toolbar", { name: "絵文字を選択" });
        await expect(picker).toBeVisible();
        await picker.getByRole("button", { name: emoji, exact: true }).click();
    }

    async beginEdit() {
        await this.revealActions();
        const editButton = this.root.getByRole("button", {
            name: "メッセージを編集",
        });
        await expect(editButton).toBeVisible();
        await editButton.click();
    }

    editTextarea() {
        return this.root.getByRole("textbox", { name: "メッセージを編集" });
    }

    async saveEdit(newText: string) {
        const textarea = this.editTextarea();
        await textarea.fill(newText);
        // 編集フォーム内の「保存」ボタン。他モーダルの「保存」と混同しないよう root スコープで引く。
        await this.root.getByRole("button", { name: "保存", exact: true }).click();
    }

    async delete() {
        await this.revealActions();
        await this.root
            .getByRole("button", { name: "メッセージを削除" })
            .click();
        await expect(
            this.root.getByText("このメッセージを削除しますか？"),
        ).toBeVisible();
        await this.root.getByRole("button", { name: "削除", exact: true }).click();
    }

    async pin() {
        await this.revealActions();
        await this.root
            .getByRole("button", { name: "ピン留めする" })
            .click();
        // トグル成立すると aria-label が「ピン留めを解除」に切り替わる。
        await expect(
            this.root.getByRole("button", { name: "ピン留めを解除" }),
        ).toBeVisible();
    }

    async unpin() {
        await this.revealActions();
        await this.root
            .getByRole("button", { name: "ピン留めを解除" })
            .click();
        await expect(
            this.root.getByRole("button", { name: "ピン留めする" }),
        ).toBeVisible();
    }

    reactionChip(emoji: string) {
        // `aria-label="{emoji} {count}件..."` 形式のチップを emoji 部分でマッチする。
        return this.root.getByRole("button", {
            name: new RegExp(`^${escapeRegExp(emoji)}\\s*\\d+`, "u"),
        });
    }
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
