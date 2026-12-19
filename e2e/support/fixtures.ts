import AxeBuilder from "@axe-core/playwright";
import type { Role } from "@antenatogram/shared";
import { test as base, expect, type APIRequestContext, type Page } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { API_URL, DEMO_PASSWORD } from "./env.ts";
import { emailTo, linkIn } from "./mail.ts";

export { expect };

/** The demo accounts from the seed (`npm run db:seed`). Tests only read their records. */
export const demo = {
  priya: "priya@example.com",
  ananya: "ananya@example.com",
  doctor: "doctor@example.com",
} as const;

export interface Account {
  email: string;
  password: string;
  fullName: string;
}

let ipCounter = 0;

export const test = base.extend<{
  /** Console errors a test expects, such as the API refusing a wrong password. */
  allowedConsoleErrors: RegExp[];
  consoleGuard: void;
}>({
  // Each test looks like a different visitor, so the API's rate limits (per IP) don't add up
  // across the whole run. The API trusts one proxy hop during end-to-end tests.
  extraHTTPHeaders: async ({}, use, testInfo) => {
    const n = testInfo.workerIndex * 1000 + ++ipCounter;
    await use({
      "X-Forwarded-For": `10.${testInfo.parallelIndex % 250}.${(n >> 8) & 255}.${n & 255}`,
    });
  },

  allowedConsoleErrors: [[], { option: true }],

  // Fail any test that logs a console error or an uncaught exception, including a request
  // the Content-Security-Policy blocks.
  consoleGuard: [
    async ({ page, allowedConsoleErrors }, use) => {
      const problems: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() !== "error") return;
        const text = `${msg.text()} ${msg.location().url}`;
        if (!allowedConsoleErrors.some((re) => re.test(text))) problems.push(text);
      });
      page.on("pageerror", (err) => problems.push(`Uncaught: ${err.message}`));
      // A blocked eval that the code catches logs nothing, so listen for violations directly.
      await page.exposeFunction("__reportCspViolation", (text: string) => problems.push(text));
      await page.addInitScript(() => {
        document.addEventListener("securitypolicyviolation", (e) => {
          const report = (window as unknown as { __reportCspViolation: (t: string) => void })
            .__reportCspViolation;
          report(`CSP blocked ${e.blockedURI} (${e.violatedDirective}) in ${e.sourceFile}`);
        });
      });
      await use();
      expect(problems, "console errors").toEqual([]);
    },
    { auto: true },
  ],
});

/** A fresh, confirmed account, made through the API with the confirmation email from Mailpit. */
export async function createAccount(
  request: APIRequestContext,
  role: Role,
  fullName = role === "doctor" ? "Dr. Test Doctor" : "Test Patient",
): Promise<Account> {
  const account = { email: uniqueEmail(role), password: "correct-horse-battery", fullName };
  const res = await request.post(`${API_URL}/api/v1/auth/register`, {
    data: { ...account, role },
  });
  expect(res.status()).toBe(202);
  const token = linkIn(await emailTo(account.email)).searchParams.get("token");
  const verified = await request.post(`${API_URL}/api/v1/auth/verify-email`, {
    data: { token },
  });
  expect(verified.status()).toBe(204);
  return account;
}

export function uniqueEmail(prefix = "e2e") {
  return `${prefix}-${randomBytes(5).toString("hex")}@example.com`;
}

/** Log in through the form and wait for the app. */
export async function logIn(page: Page, email: string, password = DEMO_PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/app/);
}

/** The app's navigation: the sidebar on desktops, the tab bar on phones. */
export function nav(page: Page) {
  return page.getByRole("navigation", { name: "Main" });
}

/**
 * Check the page against WCAG 2.2 AA with axe, once it has settled: its code loaded (screens
 * load on first visit), its heading (or an open dialog's) shown and nothing still loading.
 */
export async function expectAccessible(page: Page) {
  // An open modal hides the page behind it from assistive technology, main landmark included.
  const dialog = page.getByRole("dialog");
  if ((await dialog.count()) > 0) {
    await expect(dialog.getByRole("heading").first()).toBeVisible();
  } else {
    await expect(page.getByRole("main")).toBeVisible();
    await expect(page.locator("h1").first()).toBeVisible();
  }
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  const summary = results.violations.map(
    (v) =>
      `${v.id} (${v.impact}) on ${new URL(page.url()).pathname}${new URL(page.url()).search}: ` +
      v.nodes.map((n) => n.html.slice(0, 200)).join(" | "),
  );
  expect(summary, "accessibility violations").toEqual([]);
}
