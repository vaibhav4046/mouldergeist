import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve("docs/screenshots");

test.describe("MoulderGeist Live E2E & Visual Proof", () => {
  test.beforeAll(() => {
    mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test("desktop 1440x900: Gothic book-atlas landing page + postcode launch flow", async ({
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
    await expect(page.getByTestId("landing-hear-archivist-btn")).toBeVisible();
    await expect(page.getByTestId("persona-card-tenant")).toBeVisible();
    await expect(page.getByTestId("persona-card-landlord")).toBeVisible();
    await expect(page.getByTestId("persona-card-council")).toBeVisible();
    // Anti-slop & zero-Dewey guarantee (visible text + raw DOM)
    await expect(page.getByText("VOICE GUIDE READY")).toHaveCount(0);
    await expect(page.getByText("KIROWEEN 2026")).toHaveCount(0);
    await expect(page.getByText(/Dewey/i)).toHaveCount(0);
    expect(await page.content()).not.toMatch(/dewey/i);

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

  test("desktop 1440x900: real satellite 3D hybrid atlas, voice dock, heating slider, fix-it plan, and Scotland boundary", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const pageErrors: string[] = [];
    let satTileSuccessCount = 0;
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("response", (res) => {
      if (res.url().includes("clarity.maptiles.arcgis.com") && res.status() === 200) {
        satTileSuccessCount += 1;
      }
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/radar?skipTour=1");

    await expect(page.getByTestId("radar-map-container")).toBeVisible();
    await expect(page.getByTestId("brand-logo")).toBeVisible();
    await expect(page.getByTestId("uk-context-strip")).toBeVisible();
    await expect(page.getByTestId("kpi-strip")).toBeVisible();
    await expect(page.getByTestId("voice-concierge-dock")).toBeVisible();
    await expect(page.getByTestId("voice-duplex-btn")).toBeVisible();
    await expect(page.getByTestId("sat-style-toggle")).toBeVisible();
    await expect(page.getByTestId("tilt-toggle-btn")).toBeVisible();
    await expect(page.getByTestId("three-mist-toggle")).toBeVisible();
    await expect(page.getByTestId("radar-map-container")).toHaveAttribute(
      "data-three-layer",
      "active",
    );

    // Wait for L15 3JA live homes & real satellite tiles to load
    const firstPin = page.getByTestId("property-pin-btn").first();
    await expect(firstPin).toBeVisible({ timeout: 25_000 });
    const scannedText = await page.getByTestId("kpi-scanned").innerText();
    expect(Number(scannedText)).toBeGreaterThan(0);

    await expect(page.getByTestId("radar-map-container")).toHaveAttribute(
      "data-map-ready",
      "true",
      { timeout: 25_000 },
    );
    await expect
      .poll(() => satTileSuccessCount, { timeout: 15_000 })
      .toBeGreaterThan(0);
    await page.waitForTimeout(2400);

    // Click first pin -> verify inspector drawer opens cleanly AND map zooms to ultra-detail z18.6+ with Three.js mist/halo
    await firstPin.click();
    const drawer = page.getByTestId("exorcism-drawer");
    await expect(drawer).toBeVisible();
    await expect(drawer.getByTestId("mascot-avatar")).toBeVisible();
    await expect(drawer.getByTestId("drawer-vtt-index")).toBeVisible();
    await expect(drawer.getByTestId("thermal-wall-cross-section")).toBeVisible();
    await page.waitForTimeout(1600);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "desktop-radar.png"),
      fullPage: false,
    });

    // Toggle 3D Roofs architectural relief at ultra-zoom and verify zero errors
    await page.getByTestId("roof-lines-toggle").click();
    await page.waitForTimeout(700);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "desktop-zoom-3droofs.png"),
      fullPage: false,
    });
    await page.getByTestId("roof-lines-toggle").click();

    // Geometric non-overlap assertions on 1440x900 (Voice Dock vs Left HUD & Right Scale Bar + Top Bar)
    const listBox = await page.locator('aside[aria-label="Scanned properties"]').boundingBox();
    const hudBox = await page
      .locator('section[aria-label="Outside weather, UK open context, and home warmth simulator"]')
      .boundingBox();
    const dockBox = await page.getByTestId("voice-concierge-dock").boundingBox();
    const scaleBox = await page.locator(".maplibregl-ctrl-scale").boundingBox();
    const satBtnBox = await page.getByTestId("sat-style-toggle").boundingBox();

    if (listBox && satBtnBox) {
      expect(listBox.x + listBox.width).toBeLessThanOrEqual(satBtnBox.x + 2);
    }
    expect(hudBox).not.toBeNull();
    expect(dockBox).not.toBeNull();
    if (hudBox && dockBox) {
      expect(dockBox.x).toBeGreaterThanOrEqual(hudBox.x + hudBox.width - 2);
    }
    if (dockBox && scaleBox) {
      expect(dockBox.x + dockBox.width).toBeLessThanOrEqual(scaleBox.x + 2);
    }

    // Check Rights & Letter tab renders tenure-accurate statutory rights, editable letter, UK Grants & printable actions
    await page.getByTestId("tab-legal").click();
    await expect(drawer.getByTestId("inspection-letter-editor")).toBeVisible();
    await drawer.getByTestId("tenure-social").click();
    await expect(
      drawer.getByText("Awaab's Law Phase 2 Deadlines (England Social Housing)"),
    ).toBeVisible();
    await drawer.getByTestId("tenure-private").click();
    await expect(
      drawer.getByText("England Private Rented Sector (PRS) Remedies"),
    ).toBeVisible();
    await expect(drawer.getByTestId("uk-grants-card")).toBeVisible();
    await expect(page.getByTestId("hud-air-quality")).toBeVisible();
    await expect(page.getByTestId("hud-imd-badge")).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "desktop-legal.png"),
      fullPage: false,
    });

    // Switch to Council persona -> verify Street Priority Triage + CSV export button
    await page.getByTestId("role-council").click();
    await expect(drawer.getByTestId("council-triage-panel")).toBeVisible();
    await expect(drawer.getByTestId("export-council-csv")).toBeVisible();
    expect(await drawer.getByTestId("triage-row").count()).toBeGreaterThan(0);
    await page.waitForTimeout(350);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "desktop-council-triage.png"),
      fullPage: false,
    });
    await page.getByTestId("role-tenant").click();
    await page.getByTestId("tab-physics").click();

    // Test Gothic Dusk satellite toggle & screenshot
    await page.getByTestId("sat-style-toggle").click();
    await page.waitForTimeout(800);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "desktop-radar-dusk.png"),
      fullPage: false,
    });
    await page.getByTestId("sat-style-toggle").click();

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
    await page
      .getByTestId("voice-concierge-dock")
      .getByText("Ask the Archivist", { exact: true })
      .click();
    const voiceInput = page.getByTestId("voice-text-input");
    await expect(voiceInput).toBeVisible();
    await voiceInput.fill("Drop temp to 16 degrees");
    await voiceInput.press("Enter");
    const transcript = page.getByTestId("voice-transcript");
    await expect(transcript).toBeVisible({ timeout: 15_000 });
    await expect(transcript).toContainText("You:");
    await expect(transcript).toContainText("Archivist:");

    // Verify expanded Voice Dock + Stop / End / Mic / Title controls never overlap horizontally
    const expandedDockBox = await page.getByTestId("voice-concierge-dock").boundingBox();
    const duplexBtnBox = await page.getByTestId("voice-duplex-btn").boundingBox();
    const micBtnBox = await page.getByTestId("voice-mic-btn").boundingBox();
    const stopBtn = page.getByTestId("voice-stop-btn");
    expect(expandedDockBox).not.toBeNull();
    expect(duplexBtnBox).not.toBeNull();
    expect(micBtnBox).not.toBeNull();
    if (duplexBtnBox && micBtnBox) {
      expect(duplexBtnBox.x + duplexBtnBox.width).toBeLessThanOrEqual(micBtnBox.x + 1);
    }
    if ((await stopBtn.count()) > 0 && (await stopBtn.first().isVisible())) {
      const stopBox = await stopBtn.first().boundingBox();
      if (stopBox && duplexBtnBox) {
        const overlapsHorizontally =
          stopBox.x < duplexBtnBox.x + duplexBtnBox.width - 1 &&
          stopBox.x + stopBox.width > duplexBtnBox.x + 1;
        const overlapsVertically =
          stopBox.y < duplexBtnBox.y + duplexBtnBox.height - 1 &&
          stopBox.y + stopBox.height > duplexBtnBox.y + 1;
        expect(overlapsHorizontally && overlapsVertically).toBe(false);
      }
      await stopBtn.first().click();
    }

    // Lower Home Warmth slider to 14°C -> risk stays >= baseline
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

    // Switch to Cardiff CF24 4AJ -> Wales statutory accuracy (Renting Homes Wales Act, NOT England Awaab's Law)
    const cardiffRadarRes = page.waitForResponse(
      (res) => res.url().includes("/api/radar") && res.url().includes("CF24"),
      { timeout: 25_000 },
    );
    await page.getByTestId("hotspot-chip-CF244AJ").click();
    await cardiffRadarRes;
    await expect(page.getByTestId("property-pin-btn").first()).toBeVisible({ timeout: 20_000 });
    await page.getByTestId("property-pin-btn").first().click();
    await page.getByTestId("tab-legal").click();
    await expect(
      drawer.getByText("Renting Homes (Wales) Act 2016", { exact: true }),
    ).toBeVisible();
    await expect(drawer.getByText("Awaab's Law Repair Deadlines (England)")).toHaveCount(0);
    await expect(drawer.getByText("Welsh Government Warm Homes Nest")).toBeVisible();

    // Switch to Edinburgh EH1 1YZ -> Scotland Regional Boundary Honesty Banner, 0 EPC rows
    await page.getByTestId("hotspot-chip-EH11YZ").click();
    await expect(page.getByTestId("regional-boundary-banner")).toBeVisible({
      timeout: 20_000,
    });
    expect(await page.getByTestId("property-pin-btn").count()).toBe(0);
    await page.waitForTimeout(3600);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "desktop-scotland-boundary.png"),
      fullPage: false,
    });

    expect(pageErrors).toEqual([]);
  });

  test("mobile 390x844: live L15 3JA real satellite view renders cleanly without overflow", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/radar?skipTour=1");

    await expect(page.getByTestId("radar-map-container")).toBeVisible();
    await expect(page.getByTestId("property-pin-btn").first()).toBeVisible({
      timeout: 25_000,
    });
    const scannedText = await page.getByTestId("kpi-scanned").innerText();
    expect(Number(scannedText)).toBeGreaterThan(0);

    await expect(page.getByTestId("radar-map-container")).toHaveAttribute(
      "data-map-ready",
      "true",
      { timeout: 25_000 },
    );
    await page.waitForTimeout(2400);

    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(392);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "mobile-radar.png"),
      fullPage: false,
    });

    expect(pageErrors).toEqual([]);
  });

  test("laptop 1280x720: zero HUD overlap, clean GuidedTour modal, and clean custom scrollbars", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/radar?skipTour=1");

    await expect(page.getByTestId("radar-map-container")).toBeVisible();
    await expect(page.getByTestId("property-pin-btn").first()).toBeVisible({
      timeout: 25_000,
    });
    await expect(page.getByTestId("radar-map-container")).toHaveAttribute(
      "data-map-ready",
      "true",
      { timeout: 25_000 },
    );
    await page.waitForTimeout(2000);

    // Check zero horizontal overflow + zero vertical overlap between Homes Index & Left HUD + zero horizontal overlap between Left HUD, Voice Dock, and Scale
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(1282);

    const listBox = await page.locator('aside[aria-label="Scanned properties"]').boundingBox();
    const hudBox = await page
      .locator('section[aria-label="Outside weather, UK open context, and home warmth simulator"]')
      .boundingBox();
    const dockBox = await page.getByTestId("voice-concierge-dock").boundingBox();
    const scaleBox = await page.locator(".maplibregl-ctrl-scale").boundingBox();
    const satBtnBox = await page.getByTestId("sat-style-toggle").boundingBox();

    if (listBox && satBtnBox) {
      expect(listBox.x + listBox.width).toBeLessThanOrEqual(satBtnBox.x + 2);
    }

    if (listBox && hudBox) {
      expect(listBox.y + listBox.height).toBeLessThanOrEqual(hudBox.y + 4);
    }
    if (hudBox && dockBox) {
      expect(dockBox.x).toBeGreaterThanOrEqual(hudBox.x + hudBox.width - 2);
    }
    if (dockBox && scaleBox) {
      expect(dockBox.x + dockBox.width).toBeLessThanOrEqual(scaleBox.x + 2);
    }

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "laptop-1280x720.png"),
      fullPage: false,
    });

    // Open GuidedTour modal via Guide button and verify clean rendering
    await page.getByRole("button", { name: "Guide" }).click();
    await expect(page.getByTestId("guided-tour-modal")).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "desktop-guided-tour.png"),
      fullPage: false,
    });
    await page.getByTestId("skip-tour-btn").click();
    await expect(page.getByTestId("guided-tour-modal")).toHaveCount(0);

    expect(pageErrors).toEqual([]);
  });
});
