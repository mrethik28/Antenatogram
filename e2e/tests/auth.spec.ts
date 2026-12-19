import { emailTo, linkIn } from "../support/mail.ts";
import { createAccount, expect, logIn, test, uniqueEmail } from "../support/fixtures.ts";

test.describe("accounts", () => {
  test("sign up, confirm the email, then log in", async ({ page }) => {
    const email = uniqueEmail("signup");
    await page.goto("/register");
    await page.getByRole("radio", { name: /I'm expecting/ }).check();
    await page.getByLabel("Full name").fill("Meera Nair");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill("a-long-enough-password");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("heading", { name: `We sent a link to ${email}` })).toBeVisible();

    await page.goto(linkIn(await emailTo(email)).toString());
    await expect(page.getByRole("heading", { name: "Your email is confirmed" })).toBeVisible();

    await logIn(page, email, "a-long-enough-password");
    await expect(page.getByRole("heading", { level: 1, name: "Hello, Meera" })).toBeVisible();
  });

  test.describe(() => {
    test.use({ allowedConsoleErrors: [/status of 401/] });

    test("a wrong password is refused without saying whether the account exists", async ({
      page,
    }) => {
      await page.goto("/login");
      for (const email of ["priya@example.com", uniqueEmail("nobody")]) {
        await page.getByLabel("Email").fill(email);
        await page.getByLabel("Password", { exact: true }).fill("not-the-password");
        await page.getByRole("button", { name: "Log in" }).click();
        await expect(page.getByRole("alert")).toHaveText(/Invalid email or password/);
      }
    });
  });

  test("reset a forgotten password from the emailed link", async ({ page, request }) => {
    const account = await createAccount(request, "patient");
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill(account.email);
    await page.getByRole("button", { name: /reset link/i }).click();
    await expect(page.getByRole("heading", { name: "Look for a reset link" })).toBeVisible();

    await page.goto(linkIn(await emailTo(account.email, /password/i)).toString());
    await page.getByLabel("New password", { exact: true }).fill("a-brand-new-password");
    await page.getByLabel("Confirm new password").fill("a-brand-new-password");
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.getByRole("heading", { name: "You're all set" })).toBeVisible();

    await logIn(page, account.email, "a-brand-new-password");
  });

  test.describe(() => {
    test.use({ allowedConsoleErrors: [/auth\/refresh/] });

    test("stays logged in when a page is left while its session was refreshing", async ({
      page,
    }) => {
      await logIn(page, "priya@example.com");
      // The server rotates the refresh token, but the response (and its new cookie) never
      // reaches the browser, as when someone reloads mid-refresh. The next page sends the old
      // token.
      await page.route("**/auth/refresh", async (route) => {
        await route.fetch();
        await route.abort();
      });
      await page.reload();
      await page.unroute("**/auth/refresh");
      await page.reload();
      await expect(page.getByRole("heading", { level: 1, name: "Hello, Priya" })).toBeVisible();
    });
  });

  test("stays logged in across a reload, and logging out ends the session", async ({ page }) => {
    await logIn(page, "priya@example.com");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Hello, Priya" })).toBeVisible();

    await page.getByRole("button", { name: /account menu/i }).click();
    await page.getByRole("menuitem", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login|\/$/);
    await page.goto("/app");
    await expect(page).toHaveURL(/\/login/);
  });
});
