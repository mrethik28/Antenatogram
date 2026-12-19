/** Up to two initials for an avatar, ignoring a "Dr." title. */
export function initials(name: string) {
  const parts = name
    .replace(/^dr\.?\s+/i, "")
    .trim()
    .split(/\s+/);
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")
  ).toUpperCase();
}

/** The first name, for greetings, ignoring a "Dr." title. */
export const firstName = (name: string) =>
  name
    .replace(/^dr\.?\s+/i, "")
    .trim()
    .split(/\s+/)[0] ?? name;
