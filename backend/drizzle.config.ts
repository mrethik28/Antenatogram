import { defineConfig } from "drizzle-kit";

// Only used to generate migration files from src/db/schema.ts (`npm run db:generate`), which
// needs no database connection. Migrations are applied by src/db/migrate.ts.
export default defineConfig({
  dialect: "mysql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  casing: "snake_case",
  strict: true,
  verbose: true,
});
