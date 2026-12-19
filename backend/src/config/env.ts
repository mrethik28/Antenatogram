import { z } from "zod";

/**
 * Every setting the API reads from the environment, validated once at startup.
 * The server refuses to start if anything required is missing or malformed, instead of
 * failing later (or worse, signing tokens with an undefined secret).
 */
const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(8008),
  CORS_ORIGIN: z.url().default("http://localhost:3000"),

  DB_HOST: z.string().min(1).default("127.0.0.1"),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  DB_NAME: z.string().min(1).default("antenatogram"),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),

  JWT_SECRET: z
    .string()
    .min(32, "must be at least 32 characters; run `npm run setup` to generate one"),
});

export type Env = z.infer<typeof EnvSchema>;

/** Validate an environment object. Throws an error listing every problem at once. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = EnvSchema.safeParse(source);
  if (result.success) return result.data;
  const problems = result.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(
    `Invalid environment configuration:\n${problems}\n` +
      "Copy .env.example to .env (or run `npm run setup`) and fill it in.",
  );
}

export const env = parseEnv(process.env);
