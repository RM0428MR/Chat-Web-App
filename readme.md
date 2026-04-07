# Chat

Firebase を使ったリアルタイムチャットアプリです。実装本体は [chat-app](/Users/ak/ghq/github.com/AkitoSakurabaCreator/Chat/chat-app) にあります。

## リポジトリ構成

- `chat-app/`: React + Firebase のアプリ本体
- `docs/`: 画面キャプチャ
- `chat-app/public/`: 静的アセット

## セットアップ

```bash
git clone https://github.com/AkitoSakurabaCreator/Chat.git
cd Chat/chat-app
npm install
cp .env.example .env.local
```

`.env.local` に Firebase Web アプリの設定値を入力してください。

```env
REACT_APP_FIREBASE_API_KEY=your-api-key
REACT_APP_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
REACT_APP_FIREBASE_PROJECT_ID=your-project-id
REACT_APP_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=your-messaging-sender-id
REACT_APP_FIREBASE_APP_ID=your-app-id
```

必要な Firebase サービス:

- Firebase Authentication
- Cloud Firestore
- Google ログイン用の認証プロバイダ

## 開発コマンド

```bash
npm run dev
npm run build
npm run test
```

- `npm run dev`: 開発サーバー起動
- `npm run build`: 本番ビルド
- `npm run test`: テスト実行

## デプロイ

Firebase Hosting を使う場合:

```bash
npm run build
firebase deploy
```

## 補足

- 認証・Firestore 初期化は [firebase.ts](/Users/ak/ghq/github.com/AkitoSakurabaCreator/Chat/chat-app/src/firebase.ts) で行います。
- ログイン後は表示名、メールアドレス、プロフィール画像を使ってチャット UI を描画します。
- 画面イメージは [docs/login.png](/Users/ak/ghq/github.com/AkitoSakurabaCreator/Chat/docs/login.png) と [docs/main.png](/Users/ak/ghq/github.com/AkitoSakurabaCreator/Chat/docs/main.png) を参照してください。
