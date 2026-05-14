import { defineConfig, devices } from "@playwright/test";

// Firebase Emulator に接続する前提で、本番 Firebase へは絶対に繋がないこと。
// webServer の env と project の use.baseURL / storageState はこの前提に揃える。
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
    testDir: "./e2e",
    fullyParallel: false,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    // 並列実行下では Firebase Emulator / Vite dev server が他 worker と
    // ステートを共有して flake を生む (React 19 + emulator + 同一 storageState
    // による拡散)。常に 1 worker で逐次実行することで安定化させる。
    workers: 1,
    reporter: process.env.CI
        ? [["html", { open: "never" }], ["list"]]
        : [["html", { open: "never" }], ["list"]],
    // テスト全体タイムアウト: 累積実行で emulator のデータが増えると
    // sidebar や preview の描画が遅れ 30s では足りないケースがある。
    // 60s に緩めることで実環境のばらつきを吸収する。
    timeout: 60_000,
    expect: { timeout: 5_000 },

    use: {
        baseURL: BASE_URL,
        trace: "on-first-retry",
        screenshot: "only-on-failure",
        video: "retain-on-failure",
        viewport: { width: 1280, height: 800 },
    },

    projects: [
        {
            name: "setup",
            testMatch: /.*\.setup\.ts/,
        },
        {
            name: "chromium",
            use: {
                ...devices["Desktop Chrome"],
                // 既定で Alice のセッションを読み込む。Bob のセッションが必要なテストは
                // test.use({ storageState: AUTH_STATE.bob }) で上書きする。
                storageState: "e2e/.auth/alice.json",
            },
            dependencies: ["setup"],
        },
    ],

    // CI では firebase emulators:exec 配下で Playwright を起動するため、
    // 外側で emulator が既に走っている。ローカルでは emulator は自分で起動する前提で
    // Vite の dev server のみをここで起動する。
    webServer: {
        command: "pnpm dev --host --port 3000 --strictPort",
        url: BASE_URL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
        env: {
            VITE_FIREBASE_API_KEY: "fake-api-key",
            VITE_FIREBASE_AUTH_DOMAIN: "demo-chat-app-e2e.firebaseapp.com",
            VITE_FIREBASE_PROJECT_ID: "demo-chat-app-e2e",
            VITE_FIREBASE_STORAGE_BUCKET: "demo-chat-app-e2e.appspot.com",
            VITE_FIREBASE_MESSAGING_SENDER_ID: "0",
            VITE_FIREBASE_APP_ID: "1:0:web:0",
            VITE_USE_EMULATORS: "true",
            // 既存 emulator (rules-test 用: 9099/8080/9199) と衝突しないよう E2E 専用ポートを使う。
            VITE_AUTH_EMULATOR_PORT: "9199",
            VITE_FIRESTORE_EMULATOR_PORT: "8181",
            VITE_STORAGE_EMULATOR_PORT: "9299",
        },
    },
});
