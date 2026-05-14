# chat-app

このディレクトリが React + Firebase チャットアプリ本体です。
プロジェクト全体のセットアップ・デプロイ手順はリポジトリルートの [README](../README.md) を参照してください。

## Setup

> ルートからの一括セットアップ (`make install`) が推奨です。以下はこのディレクトリ単独で作業する場合の手順。

```bash
pnpm install
cp .env.example .env
```

`.env` に Firebase Web アプリの設定値を入力します (Vite なので `VITE_` プレフィックス必須)。

```env
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
VITE_RECAPTCHA_ENTERPRISE_KEY=your-recaptcha-key   # 任意 (App Check)
```

## Scripts

```bash
pnpm dev            # Vite dev server (http://localhost:3000)
pnpm build          # 本番ビルド (build/ に出力)
pnpm preview        # ビルド成果物のローカルプレビュー
pnpm test           # Vitest (watch)
pnpm test:run       # Vitest (1 回)
pnpm test:rules     # Firestore / Storage Rules 統合テスト (Emulator 前提)
pnpm test:e2e       # Playwright E2E (Auth + Firestore + Storage emulator 前提)
pnpm test:e2e:ui    # Playwright UI モード
pnpm test:e2e:report # 最新の HTML レポートを開く
pnpm typecheck      # `tsc --noEmit`
pnpm lint           # oxlint
pnpm lint:fix       # oxlint --fix
pnpm ci             # lint -> typecheck -> test:run -> build (ローカル CI チェック)
```

### E2E テストをローカルで動かす

E2E は Firebase Emulator (Auth / Firestore / Storage) を必要とします。CI と同じく `firebase emulators:exec` 経由で一括実行するのが簡単:

```bash
# リポジトリルートで:
firebase emulators:exec \
  --config firebase.e2e.json \
  --only auth,firestore,storage \
  --project demo-chat-app-e2e \
  "cd chat-app && pnpm test:e2e"
```

手動で emulator を上げてから走らせる場合は、別ターミナルで以下を起動してから `pnpm test:e2e` を呼びます:

```bash
firebase emulators:start \
  --config firebase.e2e.json \
  --only auth,firestore,storage \
  --project demo-chat-app-e2e
```

### E2E 設定メモ (運用上の注意)

- **`workers: 1` を固定**: Firebase Emulator 上でテスト間の state が共有されるため、並列実行は flake を生む。`playwright.config.ts` で常時 1 worker。
- **attachments spec のみ `timeout: 120s` + `retries: 2`**: 累積した emulator data で preview / lightbox の描画が遅れる単発 flake を吸収するため。
- **Channel 削除 modal の click は `{ force: true }`**: React 19 + StrictMode 下で `<dialog>` 内 effect の double-invoke による DOM detach 競合を回避 (実機の mouse click と同等)。

## App structure

```
src/
├── app/                 # Redux store 設定 (configureStore, hooks)
├── components/
│   ├── chat/            # Chat 本体、メッセージ一覧、添付プレビュー、メンション補完
│   ├── login/           # ログイン画面
│   ├── modal/           # 共通 <dialog> ベースの Modal、画像 lightbox
│   ├── pages/           # 設定 / 404
│   ├── sidebar/         # チャンネル/DM 一覧
│   └── toast/           # トースト通知
├── features/            # Redux slice (uiSlice 等)
├── hooks/               # useChatScroll, useSendMessage, useDraft, useMentionAutocomplete, useFileAttachments など
├── constants/           # Firestore path / バリデーション / アップロード上限
├── rules/               # Firestore / Storage Rules の Vitest 統合テスト
├── styles/              # デザイントークン
├── utils/               # reportError / formatFileSize / syncUserProfile など
├── firebase.ts          # Firebase 初期化 (VITE_FIREBASE_* を読む)
├── App.tsx              # ルーティング + ErrorBoundary
└── index.tsx            # createRoot エントリ
e2e/
├── tests/               # Playwright spec
├── pages/               # Page Object
└── fixtures/            # Emulator REST ヘルパー / テストユーザー / factories
```

## Firebase

- `src/firebase.ts` が `VITE_FIREBASE_*` 環境変数を読み取って初期化します (CRA 時代の `REACT_APP_*` プレフィックスは廃止済み)。
- 認証は Google プロバイダ + Auth Emulator (テスト) に対応。
- Firestore のスキーマと rules の整合は `src/rules/*.test.ts` の統合テストで保証します。
- 本番デプロイは `firebase deploy` (`make deploy`) で Hosting / Firestore Rules / Storage Rules を一括反映。

## 関連ドキュメント

- [Root README](../README.md) — プロジェクト全体の概要・セットアップ・デプロイ
- `docs/design/` — 設計ドキュメント (要件 / アーキ / 画面設計 / セキュリティ 等。整備中)
