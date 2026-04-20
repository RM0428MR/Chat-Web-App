/// <reference types="vitest/config" />
import { defineConfig } from "vite";

export default defineConfig({
    test: {
        globals: true,
        environment: "node",
        include: ["src/rules/**/*.test.ts"],
        testTimeout: 30000,
        hookTimeout: 30000,
        // Rules tests share an external emulator — run files serially to
        // avoid cross-file races on channels/pub等の共有ドキュメント。
        fileParallelism: false,
    },
});
