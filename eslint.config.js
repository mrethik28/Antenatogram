import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/node_modules/", "**/dist/", "**/coverage/"] },

  js.configs.recommended,
  tseslint.configs.recommended,

  // API and tooling run in Node.
  {
    files: ["backend/**/*.{js,ts}", "shared/**/*.ts", "scripts/**/*.mjs", "*.{js,ts}"],
    languageOptions: { globals: globals.node },
  },

  // The web app runs in the browser.
  {
    files: ["frontend/**/*.{js,jsx,ts,tsx}"],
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

  // TEMPORARY: the existing JavaScript pages are replaced by TypeScript in the redesign phase.
  // Until then their known problems show as warnings so they don't block CI.
  // Delete this block once frontend/src has no .js/.jsx files left.
  {
    files: ["frontend/src/**/*.{js,jsx}"],
    rules: {
      "@typescript-eslint/no-unused-vars": "warn",
      "react-hooks/rules-of-hooks": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/immutability": "warn",
    },
  },

  // Turn off style rules that Prettier owns. Keep this last.
  prettier,
);
