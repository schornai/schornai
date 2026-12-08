import { readFileSync } from "node:fs";

export const storyPageOptions = {
  locale: "de-AT",
  timezoneId: "Europe/Vienna",
  reducedMotion: "reduce",
};

export async function prepareStoryPage(page) {
  await page.exposeBinding("__storybookHover", async ({ frame }) => {
    await frame
      .locator('[data-visual-hover-target="true"]')
      .hover({ timeout: 5000 });
  });
  await page.addInitScript(
    (css) => {
      // Storybook recognizes its test runner and skips animation wait timeouts.
      const userAgent = navigator.userAgent;
      Object.defineProperty(navigator, "userAgent", {
        get: () => `${userAgent} StorybookTestRunner`,
      });
      const freezeAnimations = () => {
        const style = document.createElement("style");
        style.textContent = css;
        document.head.appendChild(style);
      };
      if (document.head) freezeAnimations();
      else
        addEventListener("DOMContentLoaded", freezeAnimations, { once: true });

      let channel;
      const reset = (id) => {
        window.__storyTest?.hoverTarget?.removeAttribute(
          "data-visual-hover-target",
        );
        window.__storyTest = {
          id,
          result: null,
          errors: [],
          hoverTarget: null,
          hoverPromise: null,
        };
      };
      reset(new URL(location.href).searchParams.get("id"));
      window.__selectTestStory = (id) => {
        reset(id);
        channel.emit("setCurrentStory", { storyId: id, viewMode: "story" });
      };

      // DOM userEvent.hover alone does not activate the browser's CSS :hover state.
      addEventListener(
        "pointerover",
        (event) => {
          const story = window.__storyTest;
          if (
            !event.isTrusted &&
            story.id?.endsWith("-hover") &&
            event.target instanceof Element
          ) {
            story.hoverTarget?.removeAttribute("data-visual-hover-target");
            story.hoverTarget = event.target;
            event.target.setAttribute("data-visual-hover-target", "true");
            story.hoverPromise = window
              .__storybookHover()
              .catch((error) => story.errors.push(String(error)));
          }
        },
        true,
      );
      addEventListener("error", (event) =>
        window.__storyTest.errors.push(event.message),
      );
      addEventListener("unhandledrejection", (event) =>
        window.__storyTest.errors.push(String(event.reason)),
      );

      Object.defineProperty(window, "__STORYBOOK_ADDONS_CHANNEL__", {
        configurable: true,
        get: () => channel,
        set: (value) => {
          channel = value;
          for (const event of [
            "storyFinished",
            "storyErrored",
            "storyThrewException",
            "storyMissing",
            "playFunctionThrewException",
          ]) {
            value.on(event, (payload) => {
              const story = window.__storyTest;
              if (payload?.storyId && payload.storyId !== story.id) return;
              if (story.result && story.result.event !== "storyFinished")
                return;
              story.result = { event, payload };
            });
          }
        },
      });
    },
    readFileSync(
      new URL("../../tests/visual/screenshot.css", import.meta.url),
      "utf8",
    ),
  );

  const recordError = (text) =>
    page
      .evaluate((message) => {
        window.__storyTest?.errors.push(message);
      }, text)
      .catch(() => {});
  page.on("pageerror", (error) => recordError(error.message));
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      message.text().includes("Error rendering story")
    )
      void recordError(message.text());
  });
}

export async function showStory(page, story, url, { isolated, timeout } = {}) {
  await page.mouse.move(0, 0);
  const current = new URL(page.url());
  const target = new URL(url);
  // A fresh document keeps pending work from an async story out of the next render.
  if (
    isolated ||
    story.tags?.includes("async-component") ||
    current.origin !== target.origin ||
    current.pathname !== target.pathname
  ) {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout });
  } else {
    await page.evaluate((id) => window.__selectTestStory(id), story.id);
  }
  await page.waitForFunction(() => window.__storyTest?.result, null, {
    polling: 50,
    timeout,
  });
}

export function getStoryResult(page) {
  return page.evaluate(async () => {
    const story = window.__storyTest;
    await story.hoverPromise;
    if (story.errors.length)
      return { event: "renderError", errors: story.errors };
    const { result } = story;
    if (
      result.event === "storyFinished" &&
      result.payload?.status !== "error" &&
      story.id.endsWith("-hover") &&
      !story.hoverTarget?.matches(":hover")
    ) {
      return {
        event: "renderError",
        errors: ["Hover story did not activate the browser's CSS hover state"],
      };
    }
    return result;
  });
}
