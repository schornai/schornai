import { describe, expect, it } from "vitest";
import {
  compileBaseThemeCss,
  maxBaseCssLength,
  themeFontFamilies,
} from "../packages/database/src/config/baseThemeCss";
import {
  normalizeThemeSettings,
  themeSettingsSchema,
} from "../packages/database/src/config/themeSettings";

describe("instance base theme", () => {
  it("accepts a pasted shadcn stylesheet and gives explicit root fonts precedence over Tailwind defaults", () => {
    const css = compileBaseThemeCss(
      [
        '@import "tailwindcss";',
        "@theme inline { --color-primary: var(--primary); --font-sans: var(--font-roboto); --font-heading: var(--font-sans); }",
        '@layer base { :root { --primary: oklch(0.55 0.18 270); --background: #fff; --foreground: var(--primary); --radius: 0.75rem; --font-sans: "Noto Sans", sans-serif; } }',
        ".dark { --primary: #abc; --background: rgb(0 0 0 / 90%); }",
      ].join("\n"),
    );
    expect(css).toContain("html:root{");
    expect(css).toContain('--font-sans:"Noto Sans Variable", sans-serif;');
    expect(css).toContain("--font-heading:var(--font-sans);");
    expect(css).toContain("--foreground:var(--primary);");
    expect(css).toContain("--primary:oklch(0.55 0.18 270);");
    expect(css).toContain("--radius:0.75rem;");
    expect(css).toContain(
      "html:root.dark{--primary:#abc;--background:rgb(0 0 0 / 90%);}",
    );
    expect(css).not.toMatch(/@|--color-primary|Roboto/);
  });

  it.each(themeFontFamilies)(
    "resolves %s by family name and shadcn variable in either mode",
    (family) => {
      const variable =
        "var(--font-" + family.toLowerCase().replaceAll(" ", "-") + ")";
      const css = compileBaseThemeCss(
        ':root {--font-sans: "Unknown", ' +
          family +
          ", sans-serif} .dark {--font-heading: " +
          variable +
          "}",
      );
      expect(css).toContain('html:root{--font-sans:"' + family + ' Variable"');
      expect(css).toContain(
        'html:root.dark{--font-heading:"' + family + ' Variable"',
      );
    },
  );

  it("skips unknown fonts without losing other tokens or an earlier supported font", () => {
    expect(
      compileBaseThemeCss(
        ':root {--font-sans: fantasy; --radius: 1rem; --font-heading: "Roboto Variable"; --font-heading: var(--font-other)}',
      ),
    ).toBe(
      'html:root{--radius:1rem;--font-heading:"Roboto Variable", sans-serif;}',
    );
    expect(compileBaseThemeCss(":root {--font-sans: Unknown}")).toBe("");
  });

  it("preserves Tailwind palette aliases and understands comma-containing font values", () => {
    const css = compileBaseThemeCss(
      ':root { --primary: var(--color-teal-950); --background: var(--color-white); --font-sans: "Other, Inter, Other", var(--font-public-sans, sans-serif); }',
    );
    expect(css).toBe(
      'html:root{--primary:var(--color-teal-950);--background:var(--color-white);--font-sans:"Public Sans Variable", sans-serif;}',
    );
  });

  it("emits only permitted declarations, selectors and asset-free values", () => {
    const css = compileBaseThemeCss(
      [
        '@import url("https://example.invalid/fonts");',
        "@font-face {font-family: Other; src: url(other.woff2)}",
        "body {display:none} .dark .popover {--primary:#abc}",
        ':root {background-image:url(extra.png); --unsupported:1; --primary:url(extra.png); --background:var(--arbitrary); --font-sans:"</style>"; --radius:0.5rem}',
      ].join("\n"),
    );
    expect(css).toBe("html:root{--radius:0.5rem;}");
  });

  it("keeps the original source for editing and removes empty overrides", () => {
    const baseCss = ':root { /* brand */ --font-sans: "Public Sans"; }';
    const theme = themeSettingsSchema.parse({ version: "theme-v2", baseCss });
    expect(normalizeThemeSettings(theme).baseCss).toBe(baseCss);
    expect(
      normalizeThemeSettings({ ...theme, baseCss: "  " }).baseCss,
    ).toBeUndefined();
    expect(compileBaseThemeCss("  ")).toBe("");
    for (const invalid of [
      "body {color:red}",
      "not CSS",
      " ".repeat(maxBaseCssLength + 1),
    ]) {
      expect(compileBaseThemeCss(invalid)).toBeNull();
      expect(
        themeSettingsSchema.safeParse({ ...theme, baseCss: invalid }).success,
      ).toBe(false);
    }
  });
});
