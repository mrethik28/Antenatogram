import { API_URL, DEMO_PASSWORD } from "../support/env.ts";
import { demo, expect, logIn, nav, test } from "../support/fixtures.ts";

// These tests only read the seeded demo records.

test.describe("a patient's records", () => {
  test.beforeEach(async ({ page }) => {
    await logIn(page, demo.priya);
  });

  test("home shows the week, the due date, the next visit and the latest readings", async ({
    page,
  }) => {
    await expect(page.getByRole("heading", { level: 1, name: "Hello, Priya" })).toBeVisible();
    await expect(page.getByText(/^Week 28/).first()).toBeVisible();
    await expect(page.getByText("Third trimester").first()).toBeVisible();
    await expect(page.getByText(/days to go/)).toBeVisible();
    await expect(page.getByText(/with Dr\. Meera Iyer/).first()).toBeVisible();
    for (const type of ["Weight", "Blood pressure", "Blood sugar", "Temperature"]) {
      await expect(page.getByRole("link", { name: new RegExp(type) }).first()).toBeVisible();
    }
  });

  test("each kind of reading is charted by week, with its readings listed", async ({ page }) => {
    await page.goto("/app/readings");
    const tabs = page.getByRole("tablist", { name: "Reading type" });
    for (const [tab, chart] of [
      ["Weight", "Weight"],
      ["Blood pressure", "Blood pressure"],
      ["Blood sugar", "Blood sugar"],
      ["Temperature", "Temperature"],
      ["Head (HC)", "Head circumference"],
    ] as const) {
      await tabs.getByRole("tab", { name: new RegExp(`^${tab.replace(/[()]/g, "\\$&")}`) }).click();
      await expect(page.getByRole("img", { name: new RegExp(`^${chart} chart`) })).toBeVisible();
      await expect(page.getByText("General guides, not medical advice.")).toBeVisible();
      await expect(page.getByRole("listitem").first()).toBeVisible();
    }
  });

  test("tabs work from the keyboard and remember themselves in the address", async ({ page }) => {
    await page.goto("/app/readings?type=temperature");
    await page.getByRole("tab", { name: /^Temperature/ }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: /^Head \(HC\)/ })).toBeFocused();
    await expect(page).toHaveURL(/type=hc/);
    await page.reload();
    await expect(page.getByRole("tab", { name: /^Head \(HC\)/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  test("documents open in the app", async ({ page }) => {
    await page.goto("/app/documents");
    await page.getByRole("button", { name: "Anomaly scan (20 weeks)", exact: true }).click();
    const viewer = page.getByRole("dialog", { name: "Anomaly scan (20 weeks)" });
    await expect(viewer.locator("iframe")).toBeVisible();
    await expect(viewer.getByRole("link", { name: /Download/ })).toBeVisible();
  });
});

test.describe("a doctor's view", () => {
  test.beforeEach(async ({ page }) => {
    await logIn(page, demo.doctor);
  });

  test("finds a patient by name and opens their record", async ({ page }) => {
    await expect(page.getByRole("link", { name: /Priya Sharma/ })).toBeVisible();
    await page.getByRole("searchbox", { name: /Search patients/ }).fill("anan");
    await expect(page.getByRole("link", { name: /Priya Sharma/ })).toHaveCount(0);
    await page.getByRole("link", { name: /Ananya Gupta/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Ananya Gupta" })).toBeVisible();
    for (const tab of ["Overview", "Readings", "Visits", "Documents", "History"]) {
      await page.getByRole("tab", { name: tab, exact: true }).click();
      await expect(page.getByRole("tab", { name: tab, exact: true })).toHaveAttribute(
        "aria-selected",
        "true",
      );
    }
    await expect(page.getByText("Thyroxine 50 mcg").first()).toBeVisible();
    // The history belongs to the patient: doctors read it but can't change it.
    await expect(page.getByRole("button", { name: /Edit Thyroxine/ })).toHaveCount(0);
  });

  test("the schedule lists upcoming visits", async ({ page }) => {
    await page.goto("/app/schedule");
    await expect(page.getByRole("heading", { level: 1, name: "Schedule" })).toBeVisible();
    await expect(page.getByText(/Priya Sharma|Ananya Gupta/).first()).toBeVisible();
  });
});

test.describe("who can see what", () => {
  test.use({ allowedConsoleErrors: [/status of 404/] });

  test("a doctor can't open the record of a patient who hasn't shared it", async ({
    page,
    request,
  }) => {
    const res = await request.post(`${API_URL}/api/v1/auth/login`, {
      data: { email: "kavya@example.com", password: DEMO_PASSWORD },
    });
    const kavya = (await res.json()).user.id as string;

    await logIn(page, demo.doctor);
    await page.goto(`/app/patients/${kavya}`);
    await expect(page.getByRole("heading", { name: "Couldn't load this patient" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  });

  test("each role stays in its own part of the app", async ({ page }) => {
    await logIn(page, demo.doctor);
    await page.goto("/app/readings");
    await expect(page).toHaveURL(/\/app$/);
    await expect(nav(page).getByRole("link", { name: "Readings" })).toHaveCount(0);
  });

  test("the app is served with a Content-Security-Policy", async ({ page }) => {
    await page.goto("/");
    const policy = await page
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .getAttribute("content");
    expect(policy).toContain("script-src 'self'");
    expect(policy).toContain("object-src 'none'");
  });
});

test.describe("layout", () => {
  test("a tab bar on phones, a sidebar on desktops, and nothing wider than the screen", async ({
    page,
  }, testInfo) => {
    await logIn(page, demo.priya);
    const phone = testInfo.project.name === "phone";
    const bar = nav(page);
    await expect(bar).toBeVisible();
    const box = (await bar.boundingBox())!;
    const viewport = page.viewportSize()!;
    if (phone) expect(box.y + box.height).toBeGreaterThan(viewport.height - 2);
    else expect(box.x).toBeLessThan(40);

    for (const path of [
      "/app",
      "/app/readings",
      "/app/appointments",
      "/app/documents",
      "/app/care",
      "/app/pregnancy",
      "/app/account",
    ]) {
      await page.goto(path);
      await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0);
    }
  });
});
