// Creates .env from .env.example, replacing every "change-me" with a fresh random value.
// Leaves an existing .env untouched.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const target = new URL("../.env", import.meta.url);
if (existsSync(target)) {
  console.log(".env already exists; leaving it as it is.");
} else {
  const template = readFileSync(new URL("../.env.example", import.meta.url), "utf8");
  const filled = template.replace(
    /=change-me$/gm,
    () => `=${randomBytes(32).toString("base64url")}`,
  );
  writeFileSync(target, filled, { mode: 0o600 });
  console.log("Created .env with random passwords and secrets.");
}
