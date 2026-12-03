import { expect, test } from "@playwright/test";

// Regression test for the voice-dock Stop button overlap: while the
// Archivist is thinking or speaking the Stop button appears in the dock's
// top bar. The title text and status badges used to overflow their squeezed
// column and paint across the Stop control. The dock must keep every control
// in its own box at desktop and mobile widths.
test.describe("Voice dock Stop button never overlaps", () => {
  const viewports = [
    { name: "desktop 1440x900", width: 1440, height: 900 },
    { name: "mobile 390x844", width: 390, height: 844 },
  ];

  for (const vp of viewports) {
    test(`${vp.name}: title and badges stay clear of the Stop button while thinking`, async ({
      page,
    }) => {
      test.setTimeout(120_000);
      const pageErrors: string[] = [];
      page.on("pageerror", (err) => pageErrors.push(err.message));

      await page.setViewportSize({ width: vp.width, height: vp.height });

      // Hold the thinking state: delay the assistant reply so the Stop
      // button stays on screen while we measure.
      await page.route("**/api/voice/assistant", async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 5000));
        await route.continue();
      });

      await page.goto("/radar?skipTour=1");
      await expect(page.getByTestId("radar-map-container")).toBeVisible();
      await expect(page.getByTestId("property-pin-btn").first()).toBeVisible({
        timeout: 25_000,
      });
      await page.waitForTimeout(1200);

      await page
        .getByTestId("voice-concierge-dock")
        .getByText("Ask the Archivist", { exact: true })
        .click();
      const voiceInput = page.getByTestId("voice-text-input");
      await expect(voiceInput).toBeVisible();
      await voiceInput.fill("Why is my bedroom wall cold?");
      await voiceInput.press("Enter");

      const stopBtn = page.getByTestId("voice-stop-btn");
      await expect(stopBtn).toBeVisible({ timeout: 15_000 });

      const geometry = await page.evaluate(() => {
        const dock = document.querySelector('[data-testid="voice-concierge-dock"]');
        if (!dock) return null;
        const rect = (el: Element | null) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y, w: r.width, h: r.height };
        };
        const rangeRect = (el: Element | null) => {
          if (!el) return null;
          const range = document.createRange();
          range.selectNodeContents(el);
          const r = range.getBoundingClientRect();
          return { x: r.x, y: r.y, w: r.width, h: r.height };
        };
        const titleRow = dock.querySelector(".font-display")?.closest("div.flex");
        const titleText = dock.querySelector(".font-display");
        const replyP = dock.querySelector("p.truncate");
        const replyStyle = replyP ? getComputedStyle(replyP) : null;
        const replyRect = replyP ? replyP.getBoundingClientRect() : null;
        const hud = document.querySelector(
          'section[aria-label="Outside weather, UK open context, and home warmth simulator"]',
        );
        const scale = document.querySelector(".maplibregl-ctrl-scale");
        return {
          dock: rect(dock),
          stop: rect(dock.querySelector('[data-testid="voice-stop-btn"]')),
          live: rect(dock.querySelector('[data-testid="voice-duplex-btn"]')),
          titleRowScrollW: titleRow ? titleRow.scrollWidth : null,
          titleRowClientW: titleRow ? titleRow.clientWidth : null,
          titleTextRange: rangeRect(titleText),
          replyTextOverflow: replyStyle ? replyStyle.textOverflow : null,
          replyOverflowX: replyStyle ? replyStyle.overflowX : null,
          replyWhiteSpace: replyStyle ? replyStyle.whiteSpace : null,
          replyRect: replyRect
            ? { x: replyRect.x, y: replyRect.y, w: replyRect.width, h: replyRect.height }
            : null,
          hud: rect(hud),
          scale: rect(scale),
          docScrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
        };
      });

      expect(geometry).not.toBeNull();
      if (!geometry) return;

      // The title row must not overflow its column.
      expect(geometry.titleRowScrollW).toBeLessThanOrEqual(
        (geometry.titleRowClientW ?? 0) + 1,
      );
      // The reply line must truncate inside its column: a truncated element
      // keeps scrollWidth above clientWidth by design (the clipped text is
      // still there, hidden behind the ellipsis), so the check is the
      // ellipsis style plus the visible box staying inside the dock.
      expect(geometry.replyTextOverflow).toBe("ellipsis");
      expect(geometry.replyOverflowX).toBe("hidden");
      expect(geometry.replyWhiteSpace).toBe("nowrap");
      if (geometry.replyRect && geometry.dock) {
        expect(geometry.replyRect.x + geometry.replyRect.w).toBeLessThanOrEqual(
          geometry.dock.x + geometry.dock.w + 1,
        );
      }
      // The rendered title text must not cross into the Stop button.
      const title = geometry.titleTextRange;
      const stop = geometry.stop;
      if (title && stop) {
        const overlaps =
          title.x < stop.x + stop.w &&
          title.x + title.w > stop.x &&
          title.y < stop.y + stop.h &&
          title.y + title.h > stop.y;
        expect(overlaps).toBe(false);
      }
      // Dock stays clear of the HUD and the map scale bar.
      if (geometry.dock && geometry.hud) {
        const d = geometry.dock;
        const h = geometry.hud;
        const hudOverlap =
          d.x < h.x + h.w && d.x + d.w > h.x && d.y < h.y + h.h && d.y + d.h > h.y;
        expect(hudOverlap).toBe(false);
      }
      // Dock stays clear of the map scale bar. On mobile the dock sits in
      // normal flow below the map, so its x-range legitimately extends past
      // the scale bar; what matters is the two boxes never intersect.
      if (geometry.dock && geometry.scale) {
        const d = geometry.dock;
        const s = geometry.scale;
        const scaleOverlap =
          d.x < s.x + s.w && d.x + d.w > s.x && d.y < s.y + s.h && d.y + d.h > s.y;
        expect(scaleOverlap).toBe(false);
      }
      // No horizontal page overflow at this width.
      expect(geometry.docScrollW).toBeLessThanOrEqual(geometry.innerW + 2);

      expect(pageErrors).toEqual([]);
    });
  }
});
