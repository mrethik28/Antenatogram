import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // One .env at the repo root serves the API, Docker Compose and the web app.
  // Only variables prefixed with VITE_ are exposed to the browser.
  envDir: "..",
  server: {
    host: "localhost",
    port: 3000,
    strictPort: true,
  },
});
