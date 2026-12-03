import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

import { SAFE_FRONTEND_ENV_NAMES } from "./src/Views/Config/AppConfig/Config/FrontendEnvNames.ts";
import { AppConfigLoader } from "./src/Views/Config/AppConfig/Models/AppConfigLoader.ts";

const host = process.env.TAURI_DEV_HOST;

export default defineConfig(({ mode }) => {
  const loadedEnv = loadEnv(mode, process.cwd(), "");
  AppConfigLoader.validateFrontendEnv(loadedEnv);

  const frontendDefinitions = Object.fromEntries(SAFE_FRONTEND_ENV_NAMES.map((name) => [
    `import.meta.env.${name}`,
    JSON.stringify(loadedEnv[name]),
  ]));

  const debug = process.env.TAURI_ENV_DEBUG ?? loadedEnv.TAURI_ENV_DEBUG;

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    clearScreen: false,
    server: {
      port: 1420,
      strictPort: true,
      host: host || false,
      hmr: host ? { protocol: "ws", host, port: 1421 } : undefined,
      watch: {
        ignored: ["**/src-tauri/**", "**/tests/**", "**/fixtures/**", "**/scripts/**", "**/coverage/**", "**/site/**", "**/*.md"],
      },
    },
    // No env prefix exposure: only the explicit values above are defined; TAURI_ENV_* stays build-only.
    envPrefix: [],
    define: frontendDefinitions,
    build: {
      target: "es2021",
      minify: !debug ? "esbuild" : false,
      sourcemap: !!debug,
      rolldownOptions: {
        output: {
          entryFileNames: "assets/[hash].js",
          chunkFileNames: "assets/[hash].js",
          assetFileNames: "assets/[hash][extname]",
        },
      },
    },
  };
});
