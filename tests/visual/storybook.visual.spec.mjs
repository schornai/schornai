import { test as base, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import {
  getStoryResult,
  prepareStoryPage,
  showStory,
} from "../../scripts/storybook/story-page.mjs";

// A page per worker keeps module/font caches warm for synchronous stories.
// Async stories navigate afresh so pending RSC/Suspense work from the previous
// selection cannot replace content after the current story's play checks pass.
const test = base.extend({
  visualPage: [
    async ({ browser }, use, workerInfo) => {
      const page = await browser.newPage({ ...workerInfo.project.use });
      await page.clock.setFixedTime(new Date("2026-01-15T12:00:00.000Z"));
      await prepareStoryPage(page);
      await page.addInitScript(() => {
        // Chromium full-page captures can transiently resize the viewport to
        // 1x1. Do not let that capture-only artifact remount responsive UI.
        // Real viewport changes outside capture (including mobile) still fire.
        // https://github.com/schloerke/chrome-devtools-protocol-screenshot-bug
        const ignoreCaptureEvent = (event) => {
          if (window.__visualCapturing && innerWidth === 1 && innerHeight === 1)
            event.stopImmediatePropagation();
        };
        // That transient viewport also emits synthetic pointer exits, which
        // would close otherwise visible hover tooltips during capture.
        for (const event of [
          "resize",
          "pointerout",
          "pointerleave",
          "mouseout",
          "mouseleave",
        ])
          addEventListener(event, ignoreCaptureEvent, true);
        const matchMedia = window.matchMedia.bind(window);
        window.matchMedia = (query) => {
          const media = matchMedia(query);
          media.addEventListener("change", ignoreCaptureEvent);
          return media;
        };
      });
      await use(page);
      await page.close();
    },
    { scope: "worker" },
  ],
});
const port = Number(process.env.STORYBOOK_VISUAL_PORT ?? 6106);
let count = 0;
for (const [book, directory] of [
  ["web", "apps/web"],
  ["ui", "packages/ui"],
  ["admin", "apps/admin-mac"],
]) {
  const index = JSON.parse(
    readFileSync(`${directory}/storybook-static/index.json`, "utf8"),
  );
  for (const story of Object.values(index.entries)) {
    if (story.type !== "story") continue;
    if (
      process.env.STORYBOOK_FILTER &&
      !new RegExp(process.env.STORYBOOK_FILTER).test(story.id)
    )
      continue;
    if (
      process.env.STORYBOOK_VISUAL_BOOK &&
      process.env.STORYBOOK_VISUAL_BOOK !== book
    )
      continue;
    count++;
    test(`${book}: ${story.id}`, async ({ visualPage: page }, testInfo) => {
      const theme = testInfo.project.name;
      const url = `http://127.0.0.1:${port}/${book}/iframe.html?id=${encodeURIComponent(story.id)}&viewMode=story&globals=theme:${theme};locale:de`;
      await showStory(page, story, url);
      await page.waitForLoadState("networkidle");
      // React can resolve Suspense after Storybook's initial completion event.
      if (story.tags?.includes("async-component"))
        await page.waitForTimeout(500);
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          Array.from(document.images).map((image) =>
            image.decode().catch(() => {}),
          ),
        );
      });
      const result = await getStoryResult(page);
      expect(result.event, JSON.stringify(result)).toBe("storyFinished");
      expect(result.payload?.status).not.toBe("error");
      expect(result.payload?.storyId).toBe(story.id);
      await page.evaluate(() => (window.__visualCapturing = true));
      try {
        await expect(page).toHaveScreenshot([book, `${story.id}.png`], {
          fullPage: true,
        });
      } finally {
        await page.evaluate(() => (window.__visualCapturing = false));
      }
    });
  }
}
if (!count) throw new Error("No visual stories matched the requested filters.");
