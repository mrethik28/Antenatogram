import { hash, verify } from "@node-rs/argon2";

// argon2id with the library defaults: 19 MiB of memory, 2 passes, 1 lane, which is OWASP's
// recommended minimum for argon2id.

export const hashPassword = (password: string): Promise<string> => hash(password);

/** False for a wrong password or a malformed hash; never throws for either. */
export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

/**
 * A real hash of a random password, to verify against when the email isn't registered. Doing
 * the same work in both cases means response times don't reveal which emails have accounts.
 */
let dummyHash: Promise<string> | undefined;
export const getDummyHash = (): Promise<string> => (dummyHash ??= hash(crypto.randomUUID()));
