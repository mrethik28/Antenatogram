import { fileURLToPath } from "node:url";
import { z } from "zod";

/** Uploaded files go here by default: `uploads/` at the repo root, which git ignores. */
const DEFAULT_UPLOAD_DIR = fileURLToPath(new URL("../../../uploads", import.meta.url));

/** "true"/"false" strings from the environment. z.coerce.boolean() would turn "false" into true. */
const BooleanString = z.enum(["true", "false"]).transform((v) => v === "true");

/**
 * Every setting the API reads from the environment, validated once at startup.
 * The server refuses to start if anything required is missing or malformed, instead of
 * failing later (or worse, signing tokens with an undefined secret).
 */
const EnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(8008),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    /**
     * How many reverse proxies sit in front of the API, so rate limits see the client's real IP
     * rather than the proxy's. 0 when the API is reached directly, as in local development.
     */
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),

    /** The web app's address. The API accepts browser requests only from here. */
    CORS_ORIGIN: z.url().default("http://localhost:3000"),
    /** Where links in emails point. Defaults to CORS_ORIGIN. */
    APP_URL: z.url().optional(),

    DB_HOST: z.string().min(1).default("127.0.0.1"),
    DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
    DB_NAME: z.string().min(1).default("antenatogram"),
    DB_USER: z.string().min(1),
    DB_PASSWORD: z.string().min(1),

    JWT_SECRET: z
      .string()
      .min(32, "must be at least 32 characters; run `npm run setup` to generate one"),

    SMTP_HOST: z.string().min(1).default("127.0.0.1"),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
    /** Use TLS from the start (port 465). Mailpit, the local test inbox, doesn't. */
    SMTP_SECURE: BooleanString.default(false),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    MAIL_FROM: z.string().min(1).default("Antenatogram <no-reply@antenatogram.local>"),

    /** Where uploaded documents are stored. Relative paths are resolved from the backend folder. */
    UPLOAD_DIR: z.string().min(1).default(DEFAULT_UPLOAD_DIR),
  })
  .transform((env) => ({
    ...env,
    APP_URL: (env.APP_URL ?? env.CORS_ORIGIN).replace(/\/+$/, ""),
  }));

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
