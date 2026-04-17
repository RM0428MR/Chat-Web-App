import { initializeApp, FirebaseApp } from "firebase/app";
import {
    Auth,
    browserLocalPersistence,
    browserPopupRedirectResolver,
    browserSessionPersistence,
    connectAuthEmulator,
    getAuth,
    GoogleAuthProvider,
    indexedDBLocalPersistence,
    initializeAuth,
} from "firebase/auth";
import { Firestore, getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { FirebaseStorage, getStorage, connectStorageEmulator } from "firebase/storage";
import { initializeAppCheck, ReCaptchaEnterpriseProvider, AppCheck } from "firebase/app-check";

const ENV_KEYS = [
    "VITE_FIREBASE_API_KEY",
    "VITE_FIREBASE_AUTH_DOMAIN",
    "VITE_FIREBASE_PROJECT_ID",
    "VITE_FIREBASE_STORAGE_BUCKET",
    "VITE_FIREBASE_MESSAGING_SENDER_ID",
    "VITE_FIREBASE_APP_ID",
] as const;

const getMissingEnvKeys = (): string[] =>
    ENV_KEYS.filter((key) => !import.meta.env[key]);

const missingKeys = getMissingEnvKeys();

let app: FirebaseApp | null = null;
let _auth: Auth | null = null;
let _db: Firestore | null = null;
let _storage: FirebaseStorage | null = null;
let _appCheck: AppCheck | null = null;

if (missingKeys.length === 0) {
    const firebaseConfig = {
        apiKey: import.meta.env.VITE_FIREBASE_API_KEY!,
        authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN!,
        projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID!,
        storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET!,
        messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID!,
        appId: import.meta.env.VITE_FIREBASE_APP_ID!,
    };
    app = initializeApp(firebaseConfig);
    // モバイル (iOS Safari / Chrome / Firefox) では sessionStorage が
    // ITP / ストレージ分割の影響で redirect の往復中に失われやすい。
    // indexedDB を最優先にし、利用不可な環境でも段階的にフォールバックする。
    // popupRedirectResolver を明示して、signInWithPopup / signInWithRedirect /
    // getRedirectResult 全てで同じ resolver を使わせる。
    try {
        _auth = initializeAuth(app, {
            persistence: [
                indexedDBLocalPersistence,
                browserLocalPersistence,
                browserSessionPersistence,
            ],
            popupRedirectResolver: browserPopupRedirectResolver,
        });
    } catch (err) {
        // jsdom のようにストレージクラスを解決できない環境、あるいは既に
        // getAuth 経由で初期化済みの場合は既存の Auth インスタンスを再利用する。
        console.warn("initializeAuth に失敗したため getAuth にフォールバックします:", err);
        _auth = getAuth(app);
    }
    _db = getFirestore(app);
    _storage = getStorage(app);

    // Emulator 接続（VITE_USE_EMULATORS=true の場合のみ）
    if (import.meta.env.VITE_USE_EMULATORS === "true") {
        connectAuthEmulator(_auth, "http://localhost:9099", { disableWarnings: true });
        connectFirestoreEmulator(_db, "localhost", 8088);
        connectStorageEmulator(_storage, "localhost", 9199);
        console.info("🔧 Firebase Emulators に接続しました");
    }

    // App Check — reCAPTCHA Enterprise
    const recaptchaKey = import.meta.env.VITE_RECAPTCHA_ENTERPRISE_KEY;
    if (recaptchaKey) {
        _appCheck = initializeAppCheck(app, {
            provider: new ReCaptchaEnterpriseProvider(recaptchaKey),
            isTokenAutoRefreshEnabled: true,
        });
    } else if (import.meta.env.MODE === "development") {
        // ローカル開発時はデバッグトークンを使用
        // @ts-expect-error — App Check debug token for local development
        // eslint-disable-next-line no-restricted-globals
        self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    }
} else {
    console.error(
        `Firebase の初期化をスキップしました。不足している環境変数: ${missingKeys.join(", ")}\n` +
        ".env ファイルを作成してください。テンプレート: .env.example"
    );
}

export const isFirebaseConfigured = (): boolean => missingKeys.length === 0;
export const getMissingFirebaseKeys = (): readonly string[] => missingKeys;

export const auth = _auth as Auth;
export const db = _db as Firestore;
export const storage = _storage as FirebaseStorage;
export const appCheck = _appCheck;

export const provider = new GoogleAuthProvider();
// 既存セッションに引きずられない・state 不整合を避けるため明示で選択画面を出す
provider.setCustomParameters({ prompt: "select_account" });
