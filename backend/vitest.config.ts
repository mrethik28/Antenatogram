import { defineConfig } from "vitest/config";

// Locally, settings come from the repo's .env; in CI they're set in the workflow.
// loadEnvFile doesn't override variables that are already set.
try {
  process.loadEnvFile(new URL("../.env", import.meta.url));
} catch {
  // No .env file: rely on the environment.
}

export default defineConfig({
  test: {
    globalSetup: ["./test/globalSetup.ts"],
    // Test files share one database, so they run one at a time.
    fileParallelism: false,
    // Hashing passwords with argon2 is deliberately slow; give database tests room.
    testTimeout: 15_000,
  },
});
