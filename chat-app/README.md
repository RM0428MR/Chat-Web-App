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
npm run dev
npm run build
npm run test
```

## App structure

- `src/`: アプリ本体、Redux store、hooks、Firebase 初期化
- `public/`: 画像や HTML シェルなどの静的ファイル
- `src/components/`: 画面コンポーネント
- `src/features/`: Redux slice

## Firebase

- `src/firebase.ts` が `REACT_APP_FIREBASE_*` を読み取って初期化します。
- Google ログインと Firestore を前提にしています。
