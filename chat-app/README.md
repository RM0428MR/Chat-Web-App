# chat-app

このディレクトリが React/Firebase チャットアプリ本体です。

## Setup

```bash
npm install
cp .env.example .env.local
```

`.env.local` に Firebase Web アプリの設定値を入力します。

```env
REACT_APP_FIREBASE_API_KEY=your-api-key
REACT_APP_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
REACT_APP_FIREBASE_PROJECT_ID=your-project-id
REACT_APP_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=your-messaging-sender-id
REACT_APP_FIREBASE_APP_ID=your-app-id
```

## Scripts

```bash
pnpm dev           # Vite dev server
pnpm build         # 本番ビルド
pnpm test          # Vitest (watch)
pnpm test:run      # Vitest (1 回)
pnpm test:rules    # Firestore/Storage Rules 統合テスト (Emulator 前提)
pnpm test:e2e      # Playwright E2E (Auth + Firestore + Storage emulator 前提)
pnpm test:e2e:ui   # Playwright UI モード
```

### E2E テストをローカルで動かす

1. ルート直下で E2E 用 emulator を起動する (別ターミナル):
   ```bash
   pnpm exec firebase emulators:start --config firebase.e2e.json --project demo-chat-app-e2e --only auth,firestore,storage
   ```
2. `chat-app` で E2E を実行:
   ```bash
   pnpm test:e2e
   ```
3. レポートを確認:
   ```bash
   pnpm test:e2e:report
   ```

CI では `firebase emulators:exec` で emulator と Playwright を一括実行するため、手動起動は不要。

## App structure

- `src/`: アプリ本体、Redux store、hooks、Firebase 初期化
- `public/`: 画像や HTML シェルなどの静的ファイル
- `src/components/`: 画面コンポーネント
- `src/features/`: Redux slice

## Firebase

- `src/firebase.ts` が `REACT_APP_FIREBASE_*` を読み取って初期化します。
- Google ログインと Firestore を前提にしています。
