import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/",
      "**/dist/",
      "**/coverage/",
      "e2e/.build/",
      "e2e/test-results/",
      "e2e/playwright-report/",
    ],
  },

  js.configs.recommended,
  tseslint.configs.recommended,

  // API and tooling run in Node.
  {
    files: ["backend/**/*.{js,ts}", "shared/**/*.ts", "scripts/**/*.mjs", "*.{js,ts}"],
    languageOptions: { globals: globals.node },
  },

  // The web app runs in the browser.
  {
    files: ["frontend/**/*.{ts,tsx}"],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    settings: { react: { version: "detect" } },
    plugins: {
      react,
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...react.configs.recommended.rules,
      ...react.configs["jsx-runtime"].rules,
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
    },
  },
  {
    files: ["frontend/vite.config.ts"],
    languageOptions: { globals: globals.node },
  },

  // End-to-end tests run in Node and drive the browser.
  {
    files: ["e2e/**/*.ts"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    // Playwright reads a fixture's dependencies from its first parameter, which must be a
    // destructuring pattern even when there are none: `async ({}, use) => …`.
    rules: { "no-empty-pattern": "off" },
  },

  // Unused variables: allow names starting with _ for intentionally ignored values.
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
    },
  },

  // TypeScript types replace runtime prop-types.
  { rules: { "react/prop-types": "off" } },

  // Turn off style rules that Prettier owns. Keep this last.
  prettier,
);
