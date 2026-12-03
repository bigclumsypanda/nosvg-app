import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const SOURCE_DIRECTORY = fileURLToPath(new URL("./src", import.meta.url));
const TEST_SUPPORT_DIRECTORY = fileURLToPath(new URL("./tests/Support", import.meta.url));
const TEST_SETUP_FILE = "./tests/Support/setup.ts";

const SHARED_WORKER_OPTIONS = { pool: "threads", isolate: false } as const;

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": SOURCE_DIRECTORY,
      "@test": TEST_SUPPORT_DIRECTORY,
    },
  },
  test: {
    setupFiles: [TEST_SETUP_FILE],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      reportsDirectory: "./coverage",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.d.ts"],
    },
    projects: [
      {
        resolve: {
          alias: {
            "@": SOURCE_DIRECTORY,
            "@test": TEST_SUPPORT_DIRECTORY,
          },
        },
        test: {
          ...SHARED_WORKER_OPTIONS,
          name: "node",
          environment: "node",
          setupFiles: [TEST_SETUP_FILE],
          include: ["tests/**/*.{test,spec}.ts"],
        },
      },
      {
        resolve: {
          alias: {
            "@": SOURCE_DIRECTORY,
            "@test": TEST_SUPPORT_DIRECTORY,
          },
        },
        test: {
          ...SHARED_WORKER_OPTIONS,
          name: "jsdom",
          environment: "jsdom",
          setupFiles: [TEST_SETUP_FILE],
          include: ["tests/**/*.{test,spec}.tsx"],
        },
      },
    ],
  },
});
