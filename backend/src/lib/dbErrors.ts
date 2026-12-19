/** True for MySQL's duplicate-key error, however the driver or ORM wraps it. */
export function isDuplicateKey(err: unknown): boolean {
  for (let e: unknown = err; e instanceof Error; e = e.cause) {
    if ((e as { code?: string }).code === "ER_DUP_ENTRY") return true;
  }
  return false;
}
