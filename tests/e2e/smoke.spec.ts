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
  expect(typeof body.features?.voiceAssistant).toBe("boolean");

  await page.goto("/");
  await expect(page.getByTestId("landing-postcode-input")).toBeVisible();
  await expect(page.getByTestId("landing-launch-btn")).toBeVisible();
  await expect(page.getByTestId("persona-card-tenant")).toBeVisible();

  await page.goto("/radar?skipTour=1");
  await expect(page.getByTestId("radar-map-container")).toBeVisible();
  await expect(page.getByTestId("kpi-strip")).toBeVisible();

  // Verify raw SSR HTML on /radar has server-hydrated data (no Loading... or 0 homes)
  const ssrRes = await request.get("/radar?postcode=L15+3JA");
  expect(ssrRes.ok()).toBe(true);
  const ssrHtml = await ssrRes.text();
  expect(ssrHtml).toContain("L15 3JA");
  expect(ssrHtml).not.toContain("0 homes scanned");

  // Verify central Liverpool commercial/campus postcodes resolve nearby residential EPCs when live API key is present
  const l1Res = await request.get("/api/radar?postcode=L1+1JD");
  expect(l1Res.ok()).toBe(true);
  const l1Json = await l1Res.json();
  if (l1Json.epcDataSource === "live-mhclg") {
    expect(l1Json.properties.length).toBeGreaterThan(0);
  }

  // Verify Wales UK-context reports NRW Wales instead of England-only EA
  const walesRes = await request.get(
    "/api/uk-context?lat=51.4816&lng=-3.1791&postcode=CF24+4AJ&england=true&country=Wales",
  );
  expect(walesRes.ok()).toBe(true);
  const walesJson = await walesRes.json();
  expect(walesJson.context.floods.availableInRegion).toBe(false);
  expect(walesJson.context.floods.severityLabel).toBe("NRW Wales");

  // Verify postcode-only uk-context call returns clear lat/lng required error
  const missingCoords = await request.get("/api/uk-context?postcode=L15+3JA");
  expect(missingCoords.status()).toBe(400);
  const missingJson = await missingCoords.json();
  expect(String(missingJson.error)).toContain("lat and lng are required");
});
