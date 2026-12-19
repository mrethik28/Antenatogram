import { expect } from "@playwright/test";
import { MAILPIT_URL } from "./env.ts";

interface Summary {
  ID: string;
  Subject: string;
}

/** Wait for the newest email to an address (optionally with a subject), and return its text. */
export async function emailTo(to: string, subject?: RegExp): Promise<string> {
  let found: Summary | undefined;
  await expect
    .poll(
      async () => {
        const res = await fetch(
          `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`,
        );
        const { messages } = (await res.json()) as { messages: Summary[] };
        found = messages.find((m) => !subject || subject.test(m.Subject));
        return found !== undefined;
      },
      { message: `an email to ${to}`, timeout: 15_000 },
    )
    .toBe(true);
  const res = await fetch(`${MAILPIT_URL}/api/v1/message/${found!.ID}`);
  return ((await res.json()) as { Text: string }).Text;
}

/** The link in an email's text. */
export function linkIn(text: string): URL {
  const match = /https?:\/\/\S+\?token=[\w%-]+/.exec(text);
  if (!match) throw new Error(`No link in the email:\n${text}`);
  return new URL(match[0]);
}
