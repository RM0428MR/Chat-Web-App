// Firebase Emulator の REST ヘルパ。
// 本番エンドポイントに絶対に繋がないよう、ホストは localhost 固定。
// テスト毎にクリアしたい状態 (Firestore / Auth / Storage) をまとめて扱う。

export const EMULATOR_PROJECT_ID = "demo-chat-app-e2e";

// firebase.e2e.json で定義している E2E 専用ポート。
// 既存の rules-test 用 emulator (8080/9099/9199) と絶対に衝突させないため固定値で持つ。
const hosts = {
    firestore: "http://localhost:8181",
    auth: "http://localhost:9199",
    storage: "http://localhost:9299",
} as const;

const expectLocalhost = (url: string) => {
    const parsed = new URL(url);
    if (parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") {
        throw new Error(
            `Emulator helper guard: 非 localhost へのリクエストを拒否しました: ${url}`,
        );
    }
};

const emulatorFetch = async (url: string, init?: RequestInit) => {
    expectLocalhost(url);
    const res = await fetch(url, init);
    if (!res.ok) {
        throw new Error(
            `Emulator request failed: ${init?.method ?? "GET"} ${url} -> ${res.status} ${res.statusText}`,
        );
    }
    return res;
};

export const clearFirestore = () =>
    emulatorFetch(
        `${hosts.firestore}/emulator/v1/projects/${EMULATOR_PROJECT_ID}/databases/(default)/documents`,
        { method: "DELETE" },
    );

/**
 * 累積した channels / messages / pinnedMessages のみを Firestore からまとめて削除する。
 * users / publicProfiles を残すので、 syncUserProfile を再走させず rule の前提条件
 * (`users/{uid}` の存在) を維持できる。 spec 単位の beforeEach から呼ぶ前提。
 */
export const clearChannelData = async () => {
    // 各コレクションを path 指定で DELETE すれば子サブコレクションも含めて消える。
    const paths = ["channels"];
    for (const path of paths) {
        await emulatorFetch(
            `${hosts.firestore}/emulator/v1/projects/${EMULATOR_PROJECT_ID}/databases/(default)/documents/${path}`,
            { method: "DELETE" },
        ).catch(() => {
            // コレクションがまだ無い場合の 404 を握りつぶす。
        });
    }
};

export const clearAuth = () =>
    emulatorFetch(
        `${hosts.auth}/emulator/v1/projects/${EMULATOR_PROJECT_ID}/accounts`,
        { method: "DELETE" },
    );

export const clearStorage = () =>
    emulatorFetch(
        `${hosts.storage}/emulator/v1/projects/${EMULATOR_PROJECT_ID}/buckets/${EMULATOR_PROJECT_ID}.appspot.com/o`,
        { method: "DELETE" },
    ).catch(() => {
        // Storage emulator は bucket がまだ存在しない場合に 404 を返すので握りつぶす。
    });

export const resetEmulators = async () => {
    await Promise.all([clearFirestore(), clearAuth(), clearStorage()]);
};
