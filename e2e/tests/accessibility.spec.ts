import { demo, expect, expectAccessible, logIn, test } from "../support/fixtures.ts";

// Every screen, checked with axe against WCAG 2.2 AA and best practices, at both sizes.

test.describe("accessibility", () => {
  test("public pages", async ({ page }) => {
    for (const path of ["/", "/login", "/register", "/forgot-password", "/no-such-page"]) {
      await page.goto(path);
      await expectAccessible(page);
    }
  });

  test("patient pages", async ({ page }) => {
    await logIn(page, demo.priya);
    for (const path of [
      "/app",
      "/app/readings?type=bloodpressure",
      "/app/readings?type=ac",
      "/app/appointments",
      "/app/documents",
      "/app/pregnancy",
      "/app/care",
      "/app/care?tab=history",
      "/app/care?tab=activity",
      "/app/account",
    ]) {
      await page.goto(path);
      await expectAccessible(page);
    }
  });

  test("dialogs", async ({ page }) => {
    await logIn(page, demo.priya);
    await page.getByRole("button", { name: "Log a reading" }).click();
    await expectAccessible(page);
    await page.keyboard.press("Escape");
    await page.goto("/app/documents");
    await page.getByRole("button", { name: "Upload" }).first().click();
    await expectAccessible(page);
  });

  test("doctor pages", async ({ page }) => {
    await logIn(page, demo.doctor);
    await expectAccessible(page);
    await page.getByRole("link", { name: /Priya Sharma/ }).click();
    await expect(page).toHaveURL(/\/app\/patients\//);
    for (const tab of ["overview", "readings", "visits", "documents", "history"]) {
      await page.goto(`${new URL(page.url()).pathname}?tab=${tab}`);
      await expectAccessible(page);
    }
    for (const path of ["/app/schedule", "/app/account"]) {
      await page.goto(path);
      await expectAccessible(page);
    }
  });
});
