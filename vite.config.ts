import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import path from "node:path";

/** @fontsource lists every font twice, woff2 and woff. Every browser that runs this app reads woff2. */
const woff2Only = {
  name: "woff2-only",
  enforce: "pre" as const,
  transform(code: string, id: string) {
    if (id.includes("@fontsource") && id.includes(".css")) return code.replace(/, url\([^)]*\.woff\) format\('woff'\)/g, "");
  },
};

export default defineConfig({
  root: "src/renderer",
  base: "./",
  publicDir: path.resolve(import.meta.dirname, "public"),
  plugins: [woff2Only, vue()],
  resolve: {
    alias: {
      // Vendored ShogiHome files keep their original "@/..." imports.
      "@": path.resolve(import.meta.dirname, "src/renderer/vendor/shogihome"),
    },
  },
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/renderer"),
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500,
  },
  server: {
    port: 5173,
    proxy: { "/api": "http://127.0.0.1:3210" },
  },
});
