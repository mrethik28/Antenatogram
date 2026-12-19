import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // One .env at the repo root serves the API, Docker Compose and the web app.
  // Only variables prefixed with VITE_ are exposed to the browser.
  envDir: "..",
  server: {
    host: "localhost",
    port: 3000,
    strictPort: true,
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
});
