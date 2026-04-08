# Contributing

Chat-Web-2 へのコントリビューションを歓迎します。

## 開発環境のセットアップ

```bash
# リポジトリをクローン
git clone https://github.com/AkitoSakurabaCreator/Chat-Web-2.git
cd Chat-Web-2

# Node.js 22+ & pnpm が必要
corepack enable pnpm

# 依存インストール
make install

# .env を作成（テンプレートからコピー）
cp chat-app/.env.example chat-app/.env
# Firebase プロジェクトの設定値を .env に記入

# 開発サーバー起動
make dev
```

## コミット規約

[Conventional Commits](https://www.conventionalcommits.org/ja/) に従ってください。

```
feat: チャンネル検索機能を追加
fix: メッセージ送信時のエラーハンドリングを修正
docs: README にセットアップ手順を追記
```

commitlint が pre-commit hook で自動チェックします。

## Pull Request

1. `main` から feature ブランチを切る
2. 変更を加える
3. `make ci` が通ることを確認
4. PR を作成（テンプレートに従って記入）

## コードスタイル

- oxlint でリント（`pnpm lint`）
- TypeScript strict mode
- CSS は CSS Custom Properties（`var(--color-*)` 等）を使用
