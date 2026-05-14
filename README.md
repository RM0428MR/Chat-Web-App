# Chat-Web-2

React + Firebase で構築したリアルタイムチャットアプリケーション。Discord ライクな UI で、チャンネルベースのメッセージング、ダイレクトメッセージ、リアクション、メッセージ編集/削除などの機能を備えています。

## 主な機能

- Google アカウントによるログイン
- チャンネルベースのリアルタイムメッセージング
- ダイレクトメッセージ（1:1）
- メッセージの編集・削除（論理削除）
- 絵文字リアクション
- メッセージ検索（インメモリ）
- ライト/ダークテーマ切替
- 下書き自動保存
- 送信失敗時の自動リトライ
- レスポンシブデザイン（モバイル対応）

## アーキテクチャ

```mermaid
graph TD
    A[React 19 SPA] --> B[Redux Toolkit]
    A --> C[Firebase SDK]
    C --> D[Authentication]
    C --> E[Firestore]
    C --> F[Cloud Storage]
    C --> G[App Check]
    A --> H[react-router v7]
    B --> I[userSlice]
    B --> J[channelSlice]
    B --> K[uiSlice]
```

## 技術スタック

| カテゴリ | 技術 |
| --- | --- |
| フレームワーク | React 19 (19.2) |
| 状態管理 | Redux Toolkit 2 |
| ルーティング | react-router v7 |
| BaaS | Firebase 11 (Auth, Firestore, Storage, App Check, Hosting) |
| ビルドツール | Vite 8 (rolldown) |
| 言語 | TypeScript 5 (strict) |
| ユニットテスト | Vitest 4 + Testing Library |
| E2E テスト | Playwright + Firebase Emulator |
| リント | oxlint |
| パッケージ管理 | pnpm 10 |
| CI/CD | GitHub Actions |
| Git Hooks | lefthook |
| スタイリング | Sass + CSS Custom Properties |
| UI コンポーネント | MUI 7 (`@mui/material`, `@mui/icons-material`) |
| Markdown | react-markdown 10 (+ remark-gfm / remark-breaks) |
| Error Boundary | react-error-boundary 6 |

## セットアップ

### 前提条件

- Node.js 22+
- pnpm (`corepack enable pnpm`)
- Firebase プロジェクト

### インストール

```bash
git clone https://github.com/RM0428MR/Chat-Web-2.git
cd Chat-Web-2
make install
```

### 環境変数

```bash
cp chat-app/.env.example chat-app/.env
```

`.env` に Firebase プロジェクトの設定値を記入:

```
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
VITE_RECAPTCHA_ENTERPRISE_KEY=your-recaptcha-key  # 任意
```

### 開発サーバー

```bash
make dev
# http://localhost:3000 で起動
```

### コマンド一覧

| コマンド | 説明 |
| --- | --- |
| `make dev` | 開発サーバー起動 (Vite, http://localhost:3000) |
| `make dev-emulator` | Firebase Emulator + 開発サーバーを同時起動 |
| `make emulator` | Firebase Emulator (auth/firestore/storage) のみ起動 |
| `make build` | 本番ビルド (`chat-app/build/` に出力) |
| `make test` | ユニットテスト (Vitest, 1 回) |
| `make ci` | CI チェック (install -> test -> build) |
| `make deploy` | Firebase Hosting / Rules を一括デプロイ |
| `make deploy-hosting` | Hosting のみデプロイ |
| `make deploy-rules` | Firestore / Storage Rules のみデプロイ |
| `make deploy-storage-cors` | Storage バケットの CORS 設定を適用 |
| `make preview` | ビルド成果物を Hosting Emulator で確認 |
| `make clean` | ビルド成果物削除 |

> chat-app 配下では `pnpm test:e2e` (Playwright + Firebase Emulator) も利用可能。詳細は [chat-app/README.md](./chat-app/README.md)。

## プロジェクト構成

```
Chat-Web-2/
├── chat-app/                  # React アプリ本体
│   ├── src/
│   │   ├── app/               # Redux store 設定
│   │   ├── components/
│   │   │   ├── chat/          # チャット画面 (メッセージ一覧、入力、リアクション)
│   │   │   ├── login/         # ログイン画面
│   │   │   ├── modal/         # 共通 Modal (チャンネル作成、設定、画像 lightbox 等)
│   │   │   ├── pages/         # ページコンポーネント (設定、404)
│   │   │   ├── sidebar/       # サイドバー (チャンネル/DM 一覧)
│   │   │   └── toast/         # トースト通知
│   │   ├── features/          # Redux slices
│   │   ├── hooks/             # カスタムフック (useChatScroll, useSendMessage, useDraft 等)
│   │   ├── styles/            # デザイントークン
│   │   ├── rules/             # Firestore / Storage Rules 統合テスト
│   │   └── utils/             # ユーティリティ
│   ├── e2e/                   # Playwright E2E
│   │   ├── tests/             # spec ファイル
│   │   ├── pages/             # Page Object
│   │   └── fixtures/          # Emulator ヘルパー / テストユーザー
│   ├── playwright.config.ts
│   ├── vitest.config.ts
│   └── vite.config.ts
├── firestore.rules            # Firestore セキュリティルール
├── storage.rules              # Cloud Storage セキュリティルール
├── firebase.json              # Firebase 設定 (本番)
├── firebase.e2e.json          # Firebase Emulator 設定 (E2E 用)
├── lefthook.yml               # Git hooks (pre-commit lint / pre-push build+test / commit-msg)
├── Makefile                   # タスクランナー
└── .github/workflows/ci.yml   # CI パイプライン (Lint / Typecheck / Test / E2E / Rules / audit)
```

## セキュリティ

- **メンバーシップベースアクセス制御**: チャンネルへのアクセスはメンバーまたは公開設定に基づく
- **PII 最小化**: メッセージに email を含めず、uid/displayName/photoUrl のみ
- **App Check**: reCAPTCHA Enterprise による不正リクエスト防御
- **CSP / HSTS**: Firebase Hosting のヘッダーで設定済み
- **Storage Rules**: ファイルサイズ (5MB) / Content-Type 検証
- **フィールドホワイトリスト**: Firestore Rules で許可フィールドを明示
- **git-secrets**: シークレットの誤コミット防止

## ライセンス

[MIT](./LICENSE)
