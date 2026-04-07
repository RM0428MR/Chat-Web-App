import { initializeApp, FirebaseApp } from "firebase/app";
import { Auth, getAuth, GoogleAuthProvider } from "firebase/auth";
import { Firestore, getFirestore } from "firebase/firestore";

const ENV_KEYS = [
    "REACT_APP_FIREBASE_API_KEY",
    "REACT_APP_FIREBASE_AUTH_DOMAIN",
    "REACT_APP_FIREBASE_PROJECT_ID",
    "REACT_APP_FIREBASE_STORAGE_BUCKET",
    "REACT_APP_FIREBASE_MESSAGING_SENDER_ID",
    "REACT_APP_FIREBASE_APP_ID",
] as const;

/** 不足している環境変数を検出する（throw せずに配列で返す） */
const getMissingEnvKeys = (): string[] =>
    ENV_KEYS.filter((key) => !process.env[key]);

const missingKeys = getMissingEnvKeys();

/**
 * Firebase を安全に初期化する。
 * 環境変数が不足している場合は初期化をスキップし、
 * 各 export のアクセス時にわかりやすいエラーを投げる。
 */
let app: FirebaseApp | null = null;
let _auth: Auth | null = null;
let _db: Firestore | null = null;

if (missingKeys.length === 0) {
    const firebaseConfig = {
        apiKey: process.env.REACT_APP_FIREBASE_API_KEY!,
        authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN!,
        projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID!,
        storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET!,
        messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID!,
        appId: process.env.REACT_APP_FIREBASE_APP_ID!,
    };
    app = initializeApp(firebaseConfig);
    _auth = getAuth(app);
    _db = getFirestore(app);
} else {
    console.error(
        `Firebase の初期化をスキップしました。不足している環境変数: ${missingKeys.join(", ")}\n` +
        ".env ファイルを作成してください。テンプレート: .env.example"
    );
}

/** Firebase が正しく初期化されているかを返す */
export const isFirebaseConfigured = (): boolean => missingKeys.length === 0;

/** 不足している環境変数名の一覧を返す */
export const getMissingFirebaseKeys = (): readonly string[] => missingKeys;

export const auth = _auth as Auth;
export const db = _db as Firestore;

export const provider = new GoogleAuthProvider();
