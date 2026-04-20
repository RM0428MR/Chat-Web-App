import { describe, expect, it } from "vitest";
import {
    auth,
    db,
    storage,
    provider,
    isFirebaseConfigured,
    getMissingFirebaseKeys,
} from "./firebase";

describe("firebase module exports", () => {
    it("reports configuration status without throwing", () => {
        expect(typeof isFirebaseConfigured()).toBe("boolean");
    });

    it("returns the list of missing environment keys", () => {
        const missing = getMissingFirebaseKeys();
        expect(Array.isArray(missing)).toBe(true);
        expect(missing.every((key) => typeof key === "string")).toBe(true);
    });

    it("exposes a configured GoogleAuthProvider", () => {
        expect(provider).toBeDefined();
        expect(provider.providerId).toBe("google.com");
    });

    it("exposes auth/db/storage as usable instances (or throw-on-access proxies when unconfigured)", () => {
        // Configured: 実インスタンスをそのまま公開する。Proxy でラップすると
        // SDK 内部の instanceof 判定が通らず collection()/doc() が失敗する。
        // Unconfigured: 明確な初期化エラーを投げる Proxy を公開する。
        for (const [service, name] of [
            [auth, "Auth"],
            [db, "Firestore"],
            [storage, "Storage"],
        ] as const) {
            expect(service).not.toBeNull();
            if (!isFirebaseConfigured()) {
                expect(() => {
                    void (service as unknown as Record<string, unknown>).app;
                }).toThrow(new RegExp(`Firebase ${name} is not initialized`));
            }
        }
    });
});
