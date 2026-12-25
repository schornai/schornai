import { describe, expect, it } from "vitest";
import {
  defaultDesign,
  designPresetId,
  designPresets,
  themeDesignSchema,
} from "../../packages/database/src/config/themeDesign";
import { themeSettingsSchema } from "../../packages/database/src/config/themeSettings";
import { themeSchema } from "../../packages/database/src/config/theme";
import { designVariables, themeStyles } from "../../apps/web/lib/themeDesign";

describe("application design", () => {
  it("round trips all named presets and preserves the original application defaults", () => {
    expect(themeStyles()).toBe("");
    expect(themeStyles(defaultDesign)).toBe("");
    expect(designPresetId()).toBe("schorn");
    expect(designPresets).toHaveLength(6);
    for (const { design, id } of designPresets) {
      expect(designPresetId(themeDesignSchema.parse(design))).toBe(id);
      const css = themeStyles(design);
      if (id === "schorn") continue;
      expect(css).toContain("html:root:not(.dark){");
      expect(css).toContain("html:root.dark{");
      expect(css).toContain("--primary:" + design.primary);
      expect(css).toContain("--radius:" + design.radius + "px");
      expect(css).toContain("--sidebar-ring:var(--ring)");
      expect(css).not.toMatch(/url\(|@import|<|undefined/);
    }
    expect(designPresetId({ ...defaultDesign, radius: 16 })).toBeUndefined();
  });

  it("keeps typography, rounding, surfaces and resource colors independent", () => {
    const preset = {
      ...defaultDesign,
      font: "system",
      heading: "body",
      radius: 0,
    } as const;
    expect(designVariables(preset, "light")).toEqual({
      "--font-heading": "var(--font-sans)",
      "--font-sans": "system-ui, sans-serif",
      "--radius": "0px",
    });
    const stone = { ...preset, base: "stone" } as const;
    expect(designVariables(stone, "dark")["--card"]).not.toBe(
      designVariables(stone, "light")["--card"],
    );
    expect(themeStyles(stone)).not.toContain("--primary:");
  });

  it.each([
    ["#000000", "white"],
    ["#ffffff", "black"],
    ["#00ff00", "black"],
    ["#881337", "white"],
  ])("derives states and text colors for %s", (primary, foreground) => {
    const design = { ...defaultDesign, primary };
    const light = designVariables(design, "light");
    const dark = designVariables(design, "dark");
    expect(light["--primary-foreground"]).toBe(foreground);
    expect(light["--primary"]).toBe(primary);
    if (foreground === "black") {
      expect(light["--primary-text"]).not.toBe(primary);
    }
    expect(dark["--primary-foreground"]).toBe("black");
    for (const vars of [light, dark]) {
      expect(vars["--primary-hover"]).not.toBe(vars["--primary"]);
      expect(vars["--primary-pressed"]).not.toBe(vars["--primary-hover"]);
      expect(vars["--accent-foreground"]).toBe(vars["--ring"]);
      expect(vars["--sidebar-primary"]).toBe("var(--primary)");
    }
  });

  it("ignores unsupported stored values but never accepts them in an update", () => {
    const theme = { version: "theme-v2", logo: { de: { url: "/a.svg" } } };
    const legacy = { ...theme, customCss: ":root{--primary:red}" };
    expect(themeSchema.parse(legacy)).toEqual(theme);
    expect(themeSettingsSchema.safeParse(legacy).success).toBe(false);
    for (const change of [
      { primary: "#ffaa00;</style>" },
      { radius: 9 },
      { heading: "url(x)" },
      { font: "unknown" },
      { base: "blue" },
      { other: "value" },
    ]) {
      const design = { ...defaultDesign, ...change };
      expect(themeSchema.parse({ ...theme, design })).toEqual(theme);
      expect(themeSettingsSchema.safeParse({ ...theme, design }).success).toBe(
        false,
      );
      expect(themeStyles(design as typeof defaultDesign)).toBe("");
    }
  });
});
