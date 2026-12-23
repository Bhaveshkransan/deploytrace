import { expect, test } from "@playwright/test";

test("register, monitor a service, record a deployment, and investigate an incident", async ({
  page,
}) => {
  const userName = "E2E Observer";
  await page.goto("/register");
  await page.getByLabel("Your name").fill(userName);
  await page.getByLabel("Email address").fill(`e2e-${Date.now()}@example.test`);
  await page.getByLabel("Password").fill("E2E-Verification-Password-123!");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByRole("heading", {
      name: /Good (morning|afternoon|evening), E2E/,
    }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Add a service" }).click();
  await page.getByLabel("Service name").fill("E2E Payments API");
  await page.getByLabel("Health check URL").fill("https://1.1.1.1/health");
  await page.getByRole("button", { name: "Add service" }).click();
  await expect(
    page.getByRole("link", { name: "E2E Payments API" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "E2E Payments API" }).click();

  await page.getByLabel("Version or release").fill("v1.0.0");
  await page.getByLabel("Commit SHA").fill("abcdef1");
  await page.getByLabel("Release note").fill("E2E deployment context");
  await page.getByRole("button", { name: "Record deployment" }).click();
  await expect(page.getByText("E2E deployment context")).toBeVisible();

  await page.goto("/incidents");
  await page.getByLabel("Incident title").fill("E2E payment degradation");
  await page.getByRole("button", { name: "Create incident" }).click();
  await page.getByRole("link", { name: "E2E payment degradation" }).click();
  await expect(page.getByText("v1.0.0", { exact: true })).toBeVisible();

  await page
    .getByLabel("Add an investigation note")
    .fill("Reviewed the release in the correlation window.");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(
    page.getByText("Reviewed the release in the correlation window."),
  ).toBeVisible();

  const status = page.getByRole("combobox", {
    name: "Update incident status",
  });
  await status.selectOption("investigating");
  await expect(status).toHaveValue("investigating");
  await status.selectOption("resolved");
  await expect(status).toHaveValue("resolved");
});
