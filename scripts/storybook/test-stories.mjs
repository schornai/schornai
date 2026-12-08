import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import {
  getStoryResult,
  prepareStoryPage,
  showStory,
  storyPageOptions,
} from "./story-page.mjs";

const baseURL = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const index = await fetch(`${baseURL}/index.json`).then((response) =>
  response.json(),
);
const ids = Object.values(index.entries)
  .filter((entry) => entry.type === "story")
  .filter(
    (entry) =>
      !process.env.STORYBOOK_TAG ||
      entry.tags?.includes(process.env.STORYBOOK_TAG),
  )
  .map((entry) => entry.id)
  .filter(
    (id) =>
      !process.env.STORYBOOK_FILTER ||
      new RegExp(process.env.STORYBOOK_FILTER).test(id),
  );
if (!ids.length) throw new Error("No stories matched the requested filter.");
const workers = Number(process.env.STORYBOOK_WORKERS ?? 3);
if (!Number.isInteger(workers) || workers < 1)
  throw new Error("STORYBOOK_WORKERS must be a positive integer.");
const browser = await chromium.launch({
  ...(process.env.STORYBOOK_BROWSER_CHANNEL
    ? { channel: process.env.STORYBOOK_BROWSER_CHANNEL }
    : {}),
  headless: true,
});
process.on("SIGINT", async () => {
  await browser.close();
  process.exit(130);
});
const failures = [];
let cursor = 0;
let passed = 0;
await Promise.all(
  Array.from({ length: Math.min(workers, ids.length) }, async () => {
    const page = await browser.newPage(storyPageOptions);
    await prepareStoryPage(page);
    let reload = false;
    while (cursor < ids.length) {
      const id = ids[cursor++];
      if (process.env.STORYBOOK_VERBOSE) console.log("START", id);
      let result;
      try {
        await showStory(
          page,
          index.entries[id],
          `${baseURL}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`,
          {
            isolated: reload || process.env.STORYBOOK_ISOLATED === "1",
            timeout: 15000,
          },
        );
        reload = false;
        // Suspended server components can fail after Storybook's initial completion event.
        await page.waitForTimeout(
          index.entries[id].tags?.includes("async-component") ? 1000 : 250,
        );
        result = await getStoryResult(page);
      } catch (error) {
        reload = true;
        result = {
          event: "timeout",
          message: error.message,
          text: await page
            .locator("body")
            .innerText()
            .catch(() => ""),
        };
      }
      if (
        result.event === "storyFinished" &&
        result.payload?.status !== "error" &&
        result.payload?.storyId === id
      )
        passed++;
      else {
        failures.push({ id, ...result });
        console.log("FAIL", id, JSON.stringify(result).slice(0, 400));
      }
      if ((passed + failures.length) % 25 === 0)
        console.log(
          `${passed} passed, ${failures.length} failed / ${ids.length}`,
        );
    }
    await page.close();
  }),
);
await browser.close();
const report = { baseURL, total: ids.length, passed, failures };
if (process.env.STORYBOOK_REPORT)
  await writeFile(
    process.env.STORYBOOK_REPORT,
    JSON.stringify(report, null, 2),
  );
console.log(
  `${passed}/${ids.length} stories passed; ${failures.length} failures.`,
);
if (failures.length) process.exitCode = 1;
