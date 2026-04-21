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
import { reportError } from "./utils/reportError";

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
        // jsdom など Storage クラスを解決できない環境、あるいは既に getAuth
        // 経由で初期化済みのケースのみ fallback する。それ以外は握りつぶさない。
        const shouldFallback =
            typeof indexedDB === "undefined" ||
            (err instanceof Error &&
                /already|initialized|storage/i.test(err.message));
        if (!shouldFallback) {
            throw err;
        }
        reportError(err, "firebase.initializeAuth", {
            fallback: "getAuth",
        });
        _auth = getAuth(app);
    }
    _db = getFirestore(app);
    _storage = getStorage(app);

    // Emulator 接続（VITE_USE_EMULATORS=true の場合のみ）
    if (import.meta.env.VITE_USE_EMULATORS === "true") {
        const authPort = Number(import.meta.env.VITE_AUTH_EMULATOR_PORT) || 9099;
        const firestorePort = Number(import.meta.env.VITE_FIRESTORE_EMULATOR_PORT) || 8080;
        const storagePort = Number(import.meta.env.VITE_STORAGE_EMULATOR_PORT) || 9199;
        connectAuthEmulator(_auth, `http://localhost:${authPort}`, { disableWarnings: true });
        connectFirestoreEmulator(_db, "localhost", firestorePort);
        connectStorageEmulator(_storage, "localhost", storagePort);
        console.info("🔧 Firebase Emulators に接続しました", { authPort, firestorePort, storagePort });
    }

    // App Check — reCAPTCHA Enterprise
    const recaptchaKey = import.meta.env.VITE_RECAPTCHA_ENTERPRISE_KEY;
    const appCheckDebug = import.meta.env.VITE_APPCHECK_DEBUG === "true";
    if (recaptchaKey) {
        _appCheck = initializeAppCheck(app, {
            provider: new ReCaptchaEnterpriseProvider(recaptchaKey),
            isTokenAutoRefreshEnabled: true,
        });
    } else if (import.meta.env.DEV === true && appCheckDebug) {
        // 明示的な opt-in (VITE_APPCHECK_DEBUG=true) かつ dev ビルドのみ。
        // 本番ビルドでは絶対に有効化しない。
        if (typeof window !== "undefined") {
            window.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
            console.info(
                "⚠️ App Check デバッグトークンを有効化しました (VITE_APPCHECK_DEBUG=true)。" +
                " 本番ビルドでは使用しないでください。"
            );
        }
    } else if (!recaptchaKey && import.meta.env.PROD === true) {
        console.error(
            "VITE_RECAPTCHA_ENTERPRISE_KEY が未設定です。本番ビルドでは App Check を必ず有効化してください。"
        );
    }
} else if (import.meta.env.PROD === true) {
    // 本番ビルドで env が欠落しているのは事故なので明示エラー。
    console.error(
        `Firebase の初期化に失敗しました (production build)。不足している環境変数: ${missingKeys.join(", ")}`
    );
} else {
    console.error(
        `Firebase の初期化をスキップしました。不足している環境変数: ${missingKeys.join(", ")}\n` +
        ".env ファイルを作成してください。テンプレート: .env.example"
    );
}

export const isFirebaseConfigured = (): boolean => missingKeys.length === 0;
export const getMissingFirebaseKeys = (): readonly string[] => missingKeys;

/**
 * 未初期化の Firebase サービスにアクセスした場合に明確な例外を投げる Proxy。
 * 初期化済みの場合は実インスタンスをそのまま返す。Proxy でラップすると
 * `firestore instanceof Firestore` など SDK 内部の型判定が通らず
 * `collection()` / `doc()` 等が `Expected first argument to be a ...` で
 * 失敗するため、配られるのは必ず素のインスタンスにする。
 */
const createThrowOnAccessProxy = <T extends object>(name: string): T =>
    new Proxy({} as T, {
        get() {
            throw new Error(
                `Firebase ${name} is not initialized. ` +
                `Missing env: ${missingKeys.join(", ") || "(unknown)"}`,
            );
        },
        set() {
            throw new Error(
                `Firebase ${name} is not initialized. ` +
                `Missing env: ${missingKeys.join(", ") || "(unknown)"}`,
            );
        },
        has() {
            return false;
        },
    });

const requireFirebaseInstance = <T extends object>(
    instance: T | null,
    name: string,
): T => instance ?? createThrowOnAccessProxy<T>(name);

export const auth: Auth = requireFirebaseInstance(_auth, "Auth");
export const db: Firestore = requireFirebaseInstance(_db, "Firestore");
export const storage: FirebaseStorage = requireFirebaseInstance(_storage, "Storage");
export const appCheck: AppCheck | null = _appCheck;

export const provider = new GoogleAuthProvider();
// 既存セッションに引きずられない・state 不整合を避けるため明示で選択画面を出す
provider.setCustomParameters({ prompt: "select_account" });
