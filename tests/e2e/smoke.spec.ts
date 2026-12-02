import { expect, test } from "@playwright/test";

test("home landing, real satellite radar route, and health endpoints respond", async ({
  page,
  request,
}) => {
  const health = await request.get("/api/health");
  expect(health.ok()).toBe(true);
  const body = await health.json();
  expect(body.status).toBe("ok");
  expect(body.features?.threeD).toBe(true);
  expect(body.features?.voiceAssistant).toBe(true);

  await page.goto("/");
  await expect(page.getByTestId("landing-postcode-input")).toBeVisible();
  await expect(page.getByTestId("landing-launch-btn")).toBeVisible();
  await expect(page.getByTestId("persona-card-tenant")).toBeVisible();

  await page.goto("/radar?skipTour=1");
  await expect(page.getByTestId("radar-map-container")).toBeVisible();
  await expect(page.getByTestId("kpi-strip")).toBeVisible();
});
