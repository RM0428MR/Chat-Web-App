/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
    plugins: [react()],
    test: {
        globals: true,
        environment: "jsdom",
        setupFiles: ["./src/setupTests.ts"],
        include: ["src/**/*.{test,spec}.{ts,tsx}"],
        exclude: ["src/**/rules/**", "src/rules/**", "node_modules/**"],
        coverage: {
            provider: "v8",
            reporter: ["text", "lcov"],
            include: ["src/**/*.{ts,tsx}"],
            exclude: [
                "src/**/*.test.{ts,tsx}",
                "src/**/*.spec.{ts,tsx}",
                "src/vite-env.d.ts",
                "src/setupTests.ts",
                "src/types/**",
                "src/rules/**",
            ],
            thresholds: {
                lines: 55,
                branches: 55,
                functions: 55,
                statements: 55,
            },
        },
    },
});
