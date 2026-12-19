import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { loadEnv, type Plugin } from "vite";
import { defineConfig } from "vitest/config";

/**
 * A Content-Security-Policy for the built app, as a meta tag. Only in builds: the dev server
 * needs inline scripts for hot reload. Each source, and why it's allowed:
 * - scripts and fonts: only the app's own files;
 * - styles: also inline, because dialogs add a <style> tag to stop the page scrolling behind
 *   them;
 * - images: also blob: (a document being viewed) and data: (small icons);
 * - frames: blob: only, to show a PDF the app has fetched;
 * - connections: the app itself and the API.
 */
function contentSecurityPolicy(apiUrl: string): Plugin {
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "frame-src blob:",
    `connect-src 'self' ${new URL(apiUrl).origin}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
  return {
    name: "content-security-policy",
    apply: "build",
    transformIndexHtml: () => [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: policy },
        injectTo: "head-prepend",
      },
    ],
  };
}

export default defineConfig(({ mode }) => {
  // One .env at the repo root serves the API, Docker Compose and the web app.
  // Only variables prefixed with VITE_ are exposed to the browser.
  const envDir = "..";
  const env = { ...loadEnv(mode, envDir, "VITE_"), ...process.env };
  return {
    plugins: [
      react(),
      tailwindcss(),
      contentSecurityPolicy(env.VITE_API_URL ?? "http://localhost:8008"),
    ],
    envDir,
    server: { host: "localhost", port: 3000, strictPort: true },
    // `npm run preview` serves the build where the API expects the web app to be.
    preview: { host: "localhost", port: 3000, strictPort: true },
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
      css: false,
    },
  };
});
