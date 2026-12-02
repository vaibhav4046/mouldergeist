import { expect, test } from "@playwright/test";

test("home and health endpoints respond", async ({ page, request }) => {
  const health = await request.get("/api/health");
  expect(health.ok()).toBe(true);
  const body = await health.json();
  expect(body.status).toBe("ok");

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "MoulderGeist" })).toBeVisible();
  await expect(page.getByTestId("kpi-strip")).toBeVisible();
});
