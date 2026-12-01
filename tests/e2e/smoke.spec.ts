import { expect, test } from "@playwright/test";

test("home page shows the model-not-inspection banner", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Mouldergeist" })).toBeVisible();
  await expect(page.getByText("This is a model, not an inspection.")).toBeVisible();
});
