import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vite 8 / rolldown では manualChunks をオブジェクトで書けないため、
// ベンダを関数で振り分ける。
const vendorGroups: Record<string, string[]> = {
  react: ["react", "react-dom", "react-router", "react-router-dom"],
  redux: ["@reduxjs/toolkit", "react-redux"],
  firebase: [
    "firebase/app",
    "firebase/auth",
    "firebase/firestore",
    "firebase/storage",
    "firebase/app-check",
  ],
  mui: [
    "@mui/material",
    "@mui/icons-material",
    "@emotion/react",
    "@emotion/styled",
  ],
  markdown: ["react-markdown", "remark-gfm", "remark-breaks"],
};

const manualChunks = (id: string): string | undefined => {
  if (!id.includes("node_modules")) return undefined;
  for (const [chunkName, packages] of Object.entries(vendorGroups)) {
    if (
      packages.some(
        (pkg) =>
          id.includes(`/node_modules/${pkg}/`) ||
          id.includes(`/node_modules/${pkg}@`),
      )
    ) {
      return chunkName;
    }
  }
  return undefined;
};

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    open: true,
  },
  build: {
    outDir: "build",
    sourcemap: "hidden",
    rollupOptions: {
      output: {
        manualChunks,
      },
    },
  },
});
