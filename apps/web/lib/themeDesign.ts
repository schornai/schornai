import {
  type ThemeDesign,
  defaultDesign,
  designPresetId,
  themeDesignSchema,
} from "@schornio/aibox-package-database/config/themeDesign";
import { appColorForeground } from "@schornio/aibox-package-ui/lib/app-colors";

export const fontNames = {
  "dm-sans": "DM Sans",
  geist: "Geist",
  inter: "Inter",
  lora: "Lora",
  manrope: "Manrope",
  merriweather: "Merriweather",
  "playfair-display": "Playfair Display",
};

// Slate and the original blue inherit the application's own light/dark tokens.
const grays = {
  gray: [
    "#f9fafb",
    "#f3f4f6",
    "#e5e7eb",
    "#9ca3af",
    "#6b7280",
    "#4b5563",
    "#374151",
    "#1f2937",
    "#111827",
    "#030712",
  ],
  neutral: [
    "#fafafa",
    "#f5f5f5",
    "#e5e5e5",
    "#a3a3a3",
    "#737373",
    "#525252",
    "#404040",
    "#262626",
    "#171717",
    "#0a0a0a",
  ],
  stone: [
    "#fafaf9",
    "#f5f5f4",
    "#e7e5e4",
    "#a8a29e",
    "#78716c",
    "#57534e",
    "#44403c",
    "#292524",
    "#1c1917",
    "#0c0a09",
  ],
  zinc: [
    "#fafafa",
    "#f4f4f5",
    "#e4e4e7",
    "#a1a1aa",
    "#71717a",
    "#52525b",
    "#3f3f46",
    "#27272a",
    "#18181b",
    "#09090b",
  ],
};

function surfaceColors(base: ThemeDesign["base"], dark: boolean) {
  if (base === "slate") return {};
  const [light, washed, pale, soft, medium, muted, strong, deep, ink, darkest] =
    grays[base];
  return {
    "--background": dark ? darkest : "#ffffff",
    "--border": dark ? strong : pale,
    "--card": dark ? ink : "#ffffff",
    "--card-foreground": "var(--foreground)",
    "--chart-4": "var(--muted-foreground)",
    "--foreground": dark ? light : ink,
    "--input": medium,
    "--muted": dark ? deep : washed,
    "--muted-foreground": dark ? soft : muted,
    "--popover": "var(--card)",
    "--popover-foreground": "var(--foreground)",
    "--secondary": "var(--muted)",
    "--secondary-foreground": "var(--foreground)",
    "--sidebar": "var(--muted)",
    "--sidebar-border": "var(--border)",
    "--sidebar-foreground": "var(--foreground)",
  };
}

function primaryColors(hex: string, dark: boolean) {
  if (hex === defaultDesign.primary) return {};
  const red = parseInt(hex.slice(1, 3), 16);
  const green = parseInt(hex.slice(3, 5), 16);
  const blue = parseInt(hex.slice(5, 7), 16);
  const channels = [red, green, blue];
  const bright =
    appColorForeground({ blue, green, red, type: "color-rgb" }) === "black";
  function blend(target: number, amount: number) {
    return (
      "#" +
      channels
        .map((channel) =>
          Math.round(channel + (target - channel) * amount)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")
    );
  }
  const primary = dark && !bright ? blend(255, 0.58) : hex;
  const text = dark || bright ? "black" : "white";
  // Keep the text legible in all interaction states, including pure black/white.
  const target =
    text === "black"
      ? Math.min(...channels) > 200
        ? 0
        : 255
      : Math.max(...channels) < 55
        ? 255
        : 0;
  const state = (amount: number) =>
    dark && !bright ? blend(255, 0.58 + amount) : blend(target, amount);
  // Links and navigation text sit on a surface, not on the primary fill.
  const contrast = dark
    ? bright
      ? blend(255, 0.3)
      : primary
    : bright
      ? blend(0, 0.59)
      : blend(0, 0.14);
  return {
    "--accent":
      "color-mix(in srgb, var(--primary-text) 10%, var(--background))",
    "--accent-foreground": contrast,
    "--chart-1": "var(--primary)",
    "--primary": primary,
    "--primary-foreground": text,
    "--primary-hover": state(0.1),
    "--primary-pressed": state(0.19),
    "--primary-text": bright ? contrast : primary,
    "--ring": contrast,
    "--sidebar-accent": "var(--accent)",
    "--sidebar-accent-foreground": "var(--accent-foreground)",
    "--sidebar-primary": "var(--primary)",
    "--sidebar-primary-foreground": "var(--primary-foreground)",
    "--sidebar-ring": "var(--ring)",
  };
}

export function designVariables(design: ThemeDesign, mode: "light" | "dark") {
  const { base, font, heading, primary, radius } = design;
  return {
    ...surfaceColors(base, mode === "dark"),
    ...primaryColors(primary, mode === "dark"),
    "--font-heading":
      heading === "body"
        ? "var(--font-sans)"
        : fontNames[heading] + ", Georgia, serif",
    "--font-sans":
      font === "system"
        ? "system-ui, sans-serif"
        : fontNames[font] + ", system-ui, sans-serif",
    "--radius": radius + "px",
  };
}

export function themeStyles(design?: ThemeDesign) {
  if (!design) return "";
  const { data } = themeDesignSchema.safeParse(design);
  if (!data || designPresetId(data) === "schorn") return "";
  function rule(
    selector: string,
    variables: ReturnType<typeof designVariables>,
  ) {
    return (
      selector +
      "{" +
      Object.entries(variables)
        .map(([name, value]) => name + ":" + value)
        .join(";") +
      "}"
    );
  }
  return (
    rule("html:root:not(.dark)", designVariables(data, "light")) +
    rule("html:root.dark", designVariables(data, "dark"))
  );
}
