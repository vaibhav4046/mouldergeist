import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve("docs/screenshots");

test.describe("MoulderGeist Live E2E & Visual Proof", () => {
  test.beforeAll(() => {
    mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test("desktop 1440x900: live L15 3JA radar, pin drawer, fuel-poverty slider, autoresearch, and EH1 1YZ boundary honesty", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    await expect(page.getByTestId("radar-map-container")).toBeVisible();
    await expect(page.getByTestId("kpi-strip")).toBeVisible();

    // Wait for L15 3JA live radar pins to load
    const firstPin = page.getByTestId("property-pin-btn").first();
    await expect(firstPin).toBeVisible({ timeout: 25_000 });
    const scannedText = await page.getByTestId("kpi-scanned").innerText();
    expect(Number(scannedText)).toBeGreaterThan(0);

    // Screenshot 1: Desktop 3D Kiro-purple radar (L15 3JA)
    await expect(page.getByTestId("radar-map-container")).toHaveAttribute("data-map-ready", "true", {
      timeout: 25_000,
    });
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "desktop-radar.png"),
      fullPage: false,
    });

    // Click pin -> verify Exorcism Drawer opens with Mascot, EPC, VTT
    await firstPin.click();
    const drawer = page.getByTestId("exorcism-drawer");
    await expect(drawer).toBeVisible();
    await expect(drawer.getByTestId("mascot-avatar")).toBeVisible();
    await expect(drawer.getByTestId("drawer-vtt-index")).toBeVisible();

    // Record baseline Haunt Score, then drop Indoor Temp slider to 14°C
    const scoreEl = page.getByTestId("drawer-haunt-score");
    const beforeScore = parseInt((await scoreEl.innerText()).split("/")[0].trim(), 10);

    const slider = page.getByTestId("indoor-temp-slider");
    await slider.fill("14");
    await slider.dispatchEvent("change");

    const afterScore = parseInt((await scoreEl.innerText()).split("/")[0].trim(), 10);
    expect(afterScore).toBeGreaterThanOrEqual(beforeScore);

    // Run Karpathy Autoresearch
    await page.getByTestId("tab-autoresearch").click();
    await page.getByTestId("run-autoresearch-btn").click();
    await expect(page.getByTestId("autoresearch-ledger")).toBeVisible({ timeout: 25_000 });
    const iterCount = await page.getByTestId("autoresearch-iteration").count();
    expect(iterCount).toBeGreaterThanOrEqual(1);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "desktop-autoresearch.png"),
      fullPage: false,
    });

    // Switch to Edinburgh EH1 1YZ -> Scotland Regional Boundary Honesty Banner, 0 EPC rows
    await page.getByTestId("hotspot-chip-EH11YZ").click();
    await expect(page.getByTestId("regional-boundary-banner")).toBeVisible({ timeout: 20_000 });
    expect(await page.getByTestId("property-pin-btn").count()).toBe(0);
    await page.waitForTimeout(2200);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "desktop-scotland-boundary.png"),
      fullPage: false,
    });

    expect(pageErrors).toEqual([]);
  });

  test("mobile 390x844: live L15 3JA radar renders cleanly", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await expect(page.getByTestId("property-pin-btn").first()).toBeVisible({ timeout: 25_000 });
    const scannedText = await page.getByTestId("kpi-scanned").innerText();
    expect(Number(scannedText)).toBeGreaterThan(0);

    await expect(page.getByTestId("radar-map-container")).toHaveAttribute("data-map-ready", "true", {
      timeout: 25_000,
    });
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "mobile-radar.png"),
      fullPage: false,
    });

    expect(pageErrors).toEqual([]);
  });
});
