// @ts-check
import js from "@eslint/js";
import importX from "eslint-plugin-import-x";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";
import tseslint from "typescript-eslint";

const FEATURES = ["Chat", "Documents", "Editor", "Home", "Projects", "Settings"];

const VIEW_PURPOSES = ["Components", "Containers", "Pages", "Hooks", "Models"];

const VIEW_CROSS_CUTTING = {
  Components: ["./Ui", "./Vendor"],
  Containers: ["./App"],
  Hooks: ["./App"],
  Models: ["./App"],
  Pages: [],
};

export default tseslint.config(
  {
    ignores: [
      "dist",
      "node_modules",
      "src-tauri/target",
      "src-tauri/gen",
      "src/Views/Components/Vendor/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [...tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ["scripts/**/*.mjs", "site/*.mjs"],
    languageOptions: {
      globals: { ...globals.node },
    },
  },
  {
    files: ["site/www/**/*.js"],
    languageOptions: {
      globals: { ...globals.browser },
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
      "import-x": importX,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-hooks/refs": "off",
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/preserve-manual-memoization": "off",
      "react-hooks/immutability": "off",
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: {
      globals: { ...globals.browser },
    },
    settings: {
      "import-x/resolver": {
        typescript: {
          alwaysTryTypes: true,
          project: "./tsconfig.json",
        },
      },
    },
    rules: {
      "import-x/no-cycle": ["error", { ignoreExternal: true }],
    },
  },
  {
    files: ["tests/**/*.{ts,tsx}"],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    settings: {
      "import-x/resolver": {
        typescript: {
          alwaysTryTypes: true,
          project: "./tsconfig.json",
        },
      },
    },
  },
  {
    files: ["src/Views/Components/Ui/**/*.{ts,tsx}"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: ["@tauri-apps/*", "tauri-plugin-*"],
        },
      ],
    },
  },
  {
    files: ["src/Domain/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [{ name: "react" }, { name: "react-dom" }],
          patterns: ["@tauri-apps/*", "tauri-plugin-*", "react/*", "react-dom/*"],
        },
      ],
    },
  },
  {
    files: ["src/Infrastructure/Native/Tauri/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": "off",
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "import-x/no-restricted-paths": [
        "error",
        {
          zones: [
            {
              target: "./src/Domain",
              from: "./src",
              except: ["./Domain"],
            },
            {
              target: "./src/Shared",
              from: "./src",
              except: ["./Shared"],
            },
            {
              target: "./src/Application",
              from: "./src",
              except: ["./Application", "./Domain", "./Shared"],
            },
            {
              target: "./src/Infrastructure",
              from: "./src",
              except: ["./Infrastructure", "./Application", "./Domain", "./Shared"],
            },
            {
              target: "./src/Views",
              from: "./src",
              except: ["./Views", "./Application", "./Domain", "./Shared", "./main.tsx"],
            },
            {
              target: "./src/Composition",
              from: "./src",
              except: ["./Composition", "./Application", "./Domain", "./Shared", "./Infrastructure", "./main.tsx"],
            },
            ...VIEW_PURPOSES.flatMap((purpose) => FEATURES.map((feature) => ({
              target: `./src/Views/${purpose}/${feature}`,
              from: `./src/Views/${purpose}`,
              except: [`./${feature}`, ...VIEW_CROSS_CUTTING[purpose]],
            }))),
          ],
        },
      ],
    },
  },
  {
    files: ["src/**/*.{test,spec}.{ts,tsx}"],
    rules: {
      "import-x/no-restricted-paths": "off",
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      curly: ["error", "all"],
      "max-classes-per-file": ["error", 1],
      "lines-between-class-members": ["error", "always", { exceptAfterSingleLine: true }],
      "import-x/newline-after-import": ["error", { count: 1 }],
      "no-multiple-empty-lines": ["error", { max: 1, maxEOF: 0, maxBOF: 0 }],
      "multiline-ternary": ["error", "never"],
      "no-nested-ternary": "error",
      "import-x/no-duplicates": "error",
      "import-x/order": ["error", {
        groups: ["builtin", "external", "internal", "unknown", "parent", "sibling", "index"],
        pathGroups: [{ pattern: "@/**", group: "internal", position: "before" }],
        "newlines-between": "ignore",
        alphabetize: { order: "asc", caseInsensitive: true },
      }],
      "padding-line-between-statements": [
        "error",
        { blankLine: "always", prev: "*", next: ["if", "for", "while", "switch", "try"] },
        { blankLine: "always", prev: ["if", "for", "while", "switch", "try"], next: "*" },
        { blankLine: "always", prev: "*", next: "return" },
        { blankLine: "always", prev: ["multiline-const", "multiline-let", "multiline-expression", "multiline-block-like"], next: "*" },
        { blankLine: "always", prev: "*", next: ["multiline-const", "multiline-let", "multiline-expression", "multiline-block-like"] },
      ],
    },
  },
  {
    files: ["tests/**/*.{ts,tsx}"],
    rules: {
      "max-classes-per-file": "off",
    },
  },
);
