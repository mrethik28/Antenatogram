import { createHash, randomBytes } from "node:crypto";
import { v7 as uuidv7 } from "uuid";

/** A new primary key. */
export const newId = (): string => uuidv7();

/** An unguessable token (256 bits), safe to put in a URL or a cookie. */
export const randomToken = (): string => randomBytes(32).toString("base64url");

/**
 * Hash for storing tokens. A fast hash is right here (unlike passwords): the tokens are already
 * 256 random bits, so there's nothing to brute-force.
 */
export const sha256 = (value: string): string => createHash("sha256").update(value).digest("hex");
