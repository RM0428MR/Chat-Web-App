import type { Page, Locator } from "@playwright/test";
import { expect } from "@playwright/test";
import { SidebarPage } from "./SidebarPage";
import { CreateChannelModal } from "./CreateChannelModal";
import { MessageItem } from "./MessageItem";

/**
 * チャット画面の集約 Page Object。選択は aria-label / role を優先し、data-testid は使わない。
 * 設計書 07_test_strategy.md の方針に揃えている。
 */
export class ChatPage {
    readonly page: Page;
    readonly sidebar: SidebarPage;
    readonly createChannelModal: CreateChannelModal;
    readonly messageInput: Locator;
    readonly sendButton: Locator;
    readonly attachButton: Locator;
    readonly messageList: Locator;
    readonly pinnedToggleButton: Locator;
    readonly memberListToggleButton: Locator;

    constructor(page: Page) {
        this.page = page;
        this.sidebar = new SidebarPage(page);
        this.createChannelModal = new CreateChannelModal(page);
        this.messageInput = page.locator("#message-input");
        this.sendButton = page.getByRole("button", { name: "送信" });
        this.attachButton = page.getByRole("button", {
            name: "添付ファイルを追加",
        });
        this.messageList = page.getByRole("log", { name: "メッセージ一覧" });
        // "ピン留めを解除" ボタンと衝突しないよう exact マッチにする。
        this.pinnedToggleButton = page.getByRole("button", {
            name: "ピン留め",
            exact: true,
        });
        this.memberListToggleButton = page.getByRole("button", {
            name: "メンバー一覧",
        });
    }

    async goto() {
        await this.page.goto("/");
    }

    async createChannel(
        name: string,
        options?: { description?: string; isPublic?: boolean },
    ) {
        await this.sidebar.openCreateChannel();
        await this.createChannelModal.fillAndSubmit({ name, ...options });
    }

    async openChannel(name: string) {
        await this.sidebar.openChannel(name);
        // useDraft が channelId 変更を拾って localStorage からハイドレートし直す。
        // この再初期化中に fill するとテキストが上書きされるため、placeholder が
        // 新チャンネル名に切り替わる (= ハイドレーション完了) まで待ってから入力する。
        await expect(this.messageInput).toHaveAttribute(
            "placeholder",
            new RegExp(`#${escapeRegExp(name)}`),
        );
    }

    async openDmChannel(displayName: string) {
        // DM のサイドバー表示は `@displayName` 形式。# ではなく @ ではじまる placeholder も許容する。
        await this.sidebar
            .channelButton(displayName)
            .click();
        await expect(this.messageInput).toHaveAttribute(
            "placeholder",
            new RegExp(`[@#]${escapeRegExp(displayName)}`, "i"),
        );
    }

    async sendMessage(text: string) {
        // 入力欄自体が enabled であることをまず待つ (channelId 反映待ち)。
        await expect(this.messageInput).toBeEnabled();
        await this.messageInput.fill(text);
        // useChannels や useMarkAsRead の副作用が fill 直後に走ると
        // React の再 render で value が消える稀なケースに備え、
        // value が持続しているかを確認してから送信する。駄目なら 1 回だけ再入力する。
        try {
            await expect(this.messageInput).toHaveValue(text, { timeout: 2_000 });
        } catch {
            await this.messageInput.fill(text);
            await expect(this.messageInput).toHaveValue(text);
        }
        await expect(this.sendButton).toBeEnabled();
        await this.sendButton.click();
        await expect(this.messageInput).toHaveValue("");
    }

    /** 本文テキストで 1 件のメッセージ article を引く。 */
    messageByText(text: string): MessageItem {
        const article = this.messageList
            .locator("article")
            .filter({ hasText: text })
            .first();
        return new MessageItem(this.page, article);
    }

    /** ピン留めパネルを開き、メッセージが表示されていることを確認してから返す。 */
    async openPinnedPanel(): Promise<Locator> {
        await this.pinnedToggleButton.click();
        const panel = this.page.getByRole("complementary", {
            name: "ピン留めメッセージ",
        });
        await expect(panel).toBeVisible();
        return panel;
    }

    /** メンバー一覧パネルを開いて返す。 */
    async openMemberPanel(): Promise<Locator> {
        await this.memberListToggleButton.click();
        const panel = this.page.getByRole("complementary", {
            name: "メンバー一覧",
        });
        await expect(panel).toBeVisible();
        return panel;
    }
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
