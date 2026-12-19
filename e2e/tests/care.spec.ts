import type { Page } from "@playwright/test";
import { PNG } from "../support/files.ts";
import { createAccount, expect, logIn, test, type Account } from "../support/fixtures.ts";

async function logOut(page: Page) {
  await page.getByRole("button", { name: /Account menu/ }).click();
  await page.getByRole("menuitem", { name: "Log out" }).click();
  await expect(page).not.toHaveURL(/\/app/);
}

const toast = (page: Page, text: string) =>
  expect(page.getByRole("status").filter({ hasText: text })).toBeVisible();

test.describe("a patient and a doctor", () => {
  let patient: Account;
  let doctor: Account;
  test.beforeEach(async ({ request }) => {
    [patient, doctor] = await Promise.all([
      createAccount(request, "patient", "Lakshmi Rao"),
      createAccount(request, "doctor", "Dr. Arjun Menon"),
    ]);
  });

  test("share records with a code, work on them together, then stop sharing", async ({
    page,
  }, testInfo) => {
    const phone = testInfo.project.name === "phone";

    // --- The patient starts her record ---
    await logIn(page, patient.email, patient.password);
    await page
      .getByRole("link", { name: /Add your pregnancy|pregnancy/i })
      .first()
      .click();
    await page.getByRole("button", { name: "Add a pregnancy" }).click();
    const lmp = new Date(Date.now() - 20 * 7 * 86_400_000).toISOString().slice(0, 10);
    await page.getByLabel("First day of last period (LMP)").fill(lmp);
    await page.getByRole("button", { name: "Add pregnancy" }).click();
    await expect(page.getByText(/^Week 20/).first()).toBeVisible();

    await page.goto("/app");
    await page.getByRole("button", { name: "Log a reading" }).click();
    await page.getByLabel(/Weight/).fill("61.5");
    await page.getByRole("button", { name: "Save reading" }).click();
    await toast(page, "Reading saved");
    await expect(page.getByRole("link", { name: /Weight\s*61\.5 kg/ })).toBeVisible();

    // A photo of a report: the camera on a phone, a file picker on a desktop.
    await page.goto("/app/documents");
    await page.getByRole("button", { name: "Upload" }).first().click();
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: phone ? "Take a photo" : "Choose a file" }).click();
    await (await chooser).setFiles(PNG);
    await page.getByLabel("Title").fill("Ward photo");
    await page.getByRole("dialog").getByRole("button", { name: "Upload", exact: true }).click();
    await toast(page, "Document uploaded");

    await page.goto("/app/care");
    await page.getByRole("button", { name: "Get an invite code" }).click();
    const code = await page.getByText(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/).innerText();
    await logOut(page);

    // --- The doctor links with the code and sees her record ---
    await logIn(page, doctor.email, doctor.password);
    await expect(page.getByRole("heading", { name: /No patients yet/ })).toBeVisible();
    await page.getByRole("button", { name: "Add a patient" }).first().click();
    await page.getByLabel("Invite code").fill(code);
    await page.getByRole("button", { name: "Add patient" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Lakshmi Rao" })).toBeVisible();
    await expect(page.getByText(/Week 20/).first()).toBeVisible();
    await expect(page.getByText("61.5")).toBeVisible();

    await page.getByRole("tab", { name: "Documents" }).click();
    await expect(page.getByRole("button", { name: "Ward photo", exact: true })).toBeVisible();
    // Doctors can't delete what the patient uploaded.
    await expect(page.getByRole("button", { name: "Delete Ward photo" })).toHaveCount(0);

    await page.getByRole("tab", { name: "Readings" }).click();
    await page.getByRole("tab", { name: /Femur/ }).click();
    await page.getByRole("button", { name: /Add/ }).first().click();
    await page.getByRole("textbox", { name: /Femur length/ }).fill("33");
    await page.getByRole("button", { name: "Save reading" }).click();
    await toast(page, "Reading saved");

    await page.getByRole("tab", { name: "Visits" }).click();
    await page.getByRole("button", { name: "Book a visit" }).click();
    const nextWeek = new Date(Date.now() + 7 * 86_400_000);
    nextWeek.setHours(10, 30, 0, 0);
    const local = new Date(nextWeek.getTime() - nextWeek.getTimezoneOffset() * 60_000);
    await page.getByLabel("Date and time").fill(local.toISOString().slice(0, 16));
    await page.getByLabel("Reason (optional)").fill("Anomaly scan");
    await page.getByRole("button", { name: "Book visit" }).click();
    await toast(page, "Visit booked");

    await page.goto("/app/schedule");
    await expect(page.getByText("Lakshmi Rao").first()).toBeVisible();
    await logOut(page);

    // --- The patient sees the doctor's work and who looked, then removes the doctor ---
    await logIn(page, patient.email, patient.password);
    await expect(page.getByText("with Dr. Arjun Menon")).toBeVisible();
    await page.goto("/app/readings?type=fl");
    await expect(page.getByText(/33 mm/).first()).toBeVisible();
    await expect(page.getByText(/by Dr. Arjun Menon/).first()).toBeVisible();

    await page.goto("/app/care?tab=activity");
    await expect(page.getByText("viewed your records").first()).toBeVisible();
    await expect(page.getByText("added to your records").first()).toBeVisible();

    await page.goto("/app/care");
    await page.getByRole("button", { name: "Remove" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Remove doctor" }).click();
    await expect(page.getByRole("heading", { name: "No doctors yet" })).toBeVisible();
    await logOut(page);

    // --- The doctor has lost access ---
    await logIn(page, doctor.email, doctor.password);
    await expect(page.getByRole("heading", { name: /No patients yet/ })).toBeVisible();
  });
});
