# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

### Phase 1: Security & Infrastructure

- **pnpm 移行**: npm から pnpm に移行、lockfile 生成
- **Vite 8 移行**: CRA から Vite 8 にビルドツール変更
- **TypeScript strict**: `strict: true`, `noUncheckedIndexedAccess: true`
- **Firestore Rules リライト**: メンバーシップベースアクセス制御、フィールドホワイトリスト、長さ検証
- **App Check 導入**: reCAPTCHA Enterprise によるクライアント検証
- **Storage Rules**: 画像添付用のセキュリティルール (5MB, image/png|jpeg|webp)
- **ルーティング導入**: react-router v7 (`/`, `/login`, `/channels/:id`, `/settings`, `/404`)
- **モーダル化**: `prompt()` を `CreateChannelModal` に置換、アクセシブルな `<dialog>` ベース
- **PII 最小化**: メッセージの author を `{uid, displayName, photoUrl}` に縮退
- **oxlint**: ESLint から oxlint に移行
- **lefthook**: pre-commit (lint) / pre-push (test, build) / commit-msg (commitlint)
- **Renovate**: 依存自動更新設定
- **GitHub Actions CI**: lint / test / build パイプライン
- **セキュリティヘッダー**: CSP, HSTS, Permissions-Policy

### Phase 2: Modernization

- **Vitest 4 移行**: Jest から Vitest にテストランナー変更
- **デザイントークン**: CSS Custom Properties によるライト/ダークテーマ
- **レスポンシブ対応**: モバイル向けサイドバーオーバーレイ
- **a11y 改善**: ARIA 属性、focus-visible、sr-only、セマンティック HTML

### Phase 3: Feature Expansion

- **メッセージ編集/削除**: インライン編集 UI、論理削除
- **絵文字リアクション**: Firestore サブコレクション、ピッカー UI
- **ダイレクトメッセージ**: 1:1 チャンネル作成、DM セクション表示
- **メッセージ検索**: インメモリフィルタ、`useDeferredValue` による非同期描画
- **設定画面**: 表示名編集、テーマ切替、ログアウト
- **下書き保存**: localStorage による入力テキスト永続化
- **送信リトライ**: 自動リトライ (最大2回) + 手動再送信ボタン
- **トースト通知**: 操作結果のフィードバック

### Phase 4: Polish

- **README**: アーキテクチャ図、セットアップ手順、構成図
- **CHANGELOG**: 全 Phase の変更履歴
- **コミュニティファイル**: CONTRIBUTING.md, SECURITY.md, LICENSE, GitHub テンプレート
- **設定ファイル**: .editorconfig, .gitattributes, .nvmrc, commitlint.config.js

## [0.1.0] - Initial Commit

- React + Firebase による基本チャット機能
