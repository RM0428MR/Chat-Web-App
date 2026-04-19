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
        connectAuthEmulator(_auth, "http://localhost:9099", { disableWarnings: true });
        connectFirestoreEmulator(_db, "localhost", 8080);
        connectStorageEmulator(_storage, "localhost", 9199);
        console.info("🔧 Firebase Emulators に接続しました");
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
 * 未初期化の Firebase サービスにアクセスした場合に例外を投げる Proxy。
 * `as Auth` による null キャストを廃止して、`isFirebaseConfigured()` ガードを
 * 通り抜けた場合にも silent TypeError ではなく明確なエラーで失敗させる。
 */
const createLazyFirebaseProxy = <T extends object>(
    getInstance: () => T | null,
    name: string,
): T => {
    return new Proxy({} as T, {
        get(_target, prop, receiver) {
            const instance = getInstance();
            if (instance === null) {
                throw new Error(
                    `Firebase ${name} is not initialized. ` +
                    `Missing env: ${missingKeys.join(", ") || "(unknown)"}`,
                );
            }
            const value = Reflect.get(instance as object, prop, receiver);
            return typeof value === "function" ? value.bind(instance) : value;
        },
        set(_target, prop, value, receiver) {
            const instance = getInstance();
            if (instance === null) {
                throw new Error(
                    `Firebase ${name} is not initialized. ` +
                    `Missing env: ${missingKeys.join(", ") || "(unknown)"}`,
                );
            }
            return Reflect.set(instance as object, prop, value, receiver);
        },
        has(_target, prop) {
            const instance = getInstance();
            return instance !== null && prop in (instance as object);
        },
    });
};

export const auth: Auth = createLazyFirebaseProxy(() => _auth, "Auth");
export const db: Firestore = createLazyFirebaseProxy(() => _db, "Firestore");
export const storage: FirebaseStorage = createLazyFirebaseProxy(() => _storage, "Storage");
export const appCheck: AppCheck | null = _appCheck;

export const provider = new GoogleAuthProvider();
// 既存セッションに引きずられない・state 不整合を避けるため明示で選択画面を出す
provider.setCustomParameters({ prompt: "select_account" });
