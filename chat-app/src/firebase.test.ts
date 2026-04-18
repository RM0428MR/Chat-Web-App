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

    it("exposes auth/db/storage as accessor proxies", () => {
        // Whether or not the runtime is configured, these should be object-like
        // proxies. Accessing a known property either succeeds (configured) or
        // throws a clear initialization error (unconfigured).
        for (const [service, name] of [
            [auth, "Auth"],
            [db, "Firestore"],
            [storage, "Storage"],
        ] as const) {
            expect(service).not.toBeNull();
            if (!isFirebaseConfigured()) {
                expect(() => {
                    // Any property access on the proxy should trip the null check.
                    void (service as unknown as Record<string, unknown>).app;
                }).toThrow(new RegExp(`Firebase ${name} is not initialized`));
            }
        }
    });
});
