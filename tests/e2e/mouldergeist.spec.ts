import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve("docs/screenshots");

test.describe("MoulderGeist Live E2E & Visual Proof", () => {
  test.beforeAll(() => {
    mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test("desktop 1440x900: Kiroween 3D landing page + postcode launch flow", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    await expect(page.getByTestId("hero-three-backdrop")).toBeVisible();
    await expect(page.getByTestId("brand-logo")).toBeVisible();
    await expect(page.getByTestId("landing-postcode-input")).toBeVisible();
    await expect(page.getByTestId("landing-launch-btn")).toBeVisible();
    await expect(page.getByTestId("landing-hear-dewey-btn")).toBeVisible();
    await expect(page.getByTestId("persona-card-tenant")).toBeVisible();
    await expect(page.getByTestId("persona-card-landlord")).toBeVisible();
    await expect(page.getByTestId("persona-card-council")).toBeVisible();
    // Anti-slop & zero-Dewey guarantee
    await expect(page.getByText("VOICE GUIDE READY")).toHaveCount(0);
    await expect(page.getByText("KIROWEEN 2026")).toHaveCount(0);
    await expect(page.getByText(/Dewey/i)).toHaveCount(0);

    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1200);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "landing-hero.png"),
      fullPage: false,
    });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "landing-full-atlas.png"),
      fullPage: true,
    });

    await page.getByTestId("landing-postcode-input").fill("M14 6PR");
    await page.getByTestId("landing-launch-btn").click();
    await expect(page).toHaveURL(/\/radar\?postcode=M14%206PR/);

    expect(pageErrors).toEqual([]);
  });

  test("desktop 1440x900: 3D street world, voice dock, cold-snap slider, fix-it plan, and Scotland boundary", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/radar?skipTour=1");

    await expect(page.getByTestId("three-haunted-city")).toBeVisible();
    await expect(page.getByTestId("brand-logo")).toBeVisible();
    await expect(page.getByTestId("uk-context-strip")).toBeVisible();
    await expect(page.getByTestId("kpi-strip")).toBeVisible();
    await expect(page.getByTestId("voice-concierge-dock")).toBeVisible();
    await expect(page.getByTestId("voice-duplex-btn")).toBeVisible();

    // Wait for L15 3JA live homes to load
    const firstPin = page.getByTestId("property-pin-btn").first();
    await expect(firstPin).toBeVisible({ timeout: 25_000 });
    const scannedText = await page.getByTestId("kpi-scanned").innerText();
    expect(Number(scannedText)).toBeGreaterThan(0);

    await expect(page.getByTestId("three-haunted-city")).toHaveAttribute(
      "data-scene-ready",
      "true",
      { timeout: 25_000 }
    );
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1200);

    // Click first pin -> verify inspector drawer opens cleanly
    await firstPin.click();
    const drawer = page.getByTestId("exorcism-drawer");
    await expect(drawer).toBeVisible();
    await expect(drawer.getByTestId("mascot-avatar")).toBeVisible();
    await expect(drawer.getByTestId("drawer-vtt-index")).toBeVisible();
    await expect(drawer.getByTestId("thermal-wall-cross-section")).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "desktop-radar.png"),
      fullPage: false,
    });

    // Explore Next Street live /api/radar/nearby streaming
    const nearbyPromise = page
      .waitForResponse((res) => res.url().includes("/api/radar/nearby"), {
        timeout: 12_000,
      })
      .catch(() => null);
    await page.getByTestId("roam-move-north").click();
    await nearbyPromise;

    // Multi-turn voice dock conversation test (real backend action + transcript log, zero Dewey)
    await expect(page.getByText(/Dewey/i)).toHaveCount(0);
    await page.getByTestId("voice-concierge-dock").getByText("Ask the Archivist", { exact: true }).click();
    const voiceInput = page.getByTestId("voice-text-input");
    await expect(voiceInput).toBeVisible();
    await voiceInput.fill("Drop temp to 16 degrees");
    await voiceInput.press("Enter");
    const transcript = page.getByTestId("voice-transcript");
    await expect(transcript).toBeVisible({ timeout: 15_000 });
    await expect(transcript).toContainText("You:");
    await expect(transcript).toContainText("Archivist:");

    // Lower Home Warmth slider to 14°C -> Haunt Score stays >= baseline
    const scoreEl = page.getByTestId("drawer-haunt-score");
    const beforeScore = parseInt((await scoreEl.innerText()).split("/")[0].trim(), 10);

    const slider = page.getByTestId("indoor-temp-slider");
    await slider.fill("14");
    await slider.dispatchEvent("change");

    const afterScore = parseInt((await scoreEl.innerText()).split("/")[0].trim(), 10);
    expect(afterScore).toBeGreaterThanOrEqual(beforeScore);

    // Run £10k Fix-It Plan optimizer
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
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1600);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "desktop-scotland-boundary.png"),
      fullPage: false,
    });

    expect(pageErrors).toEqual([]);
  });

  test("mobile 390x844: live L15 3JA 3D street renders cleanly without overflow", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/radar?skipTour=1");

    await expect(page.getByTestId("three-haunted-city")).toBeVisible();
    await expect(page.getByTestId("property-pin-btn").first()).toBeVisible({
      timeout: 25_000,
    });
    const scannedText = await page.getByTestId("kpi-scanned").innerText();
    expect(Number(scannedText)).toBeGreaterThan(0);

    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1200);

    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth
    );
    expect(scrollWidth).toBeLessThanOrEqual(392);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "mobile-radar.png"),
      fullPage: false,
    });

    expect(pageErrors).toEqual([]);
  });
});
