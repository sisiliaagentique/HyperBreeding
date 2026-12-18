import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  server: { port: 5178, strictPort: true },
  build: { outDir: "dist", chunkSizeWarningLimit: 2000 },
  test: { include: ["tests/**/*.test.ts"], environment: "node" },
} as any);
