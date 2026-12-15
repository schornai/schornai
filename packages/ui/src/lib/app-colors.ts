import type { AppColor } from "@schornio/aibox-package-database/_shared/_types";

function rgb(red: number, green: number, blue: number) {
  return { type: "color-rgb", red, green, blue } as const;
}

// workspaceColors in tokens/schorn.json. Persist the RGB value so existing
// clients and exported resources can render it without a palette lookup.
export const workspaceColors = {
  ruby: rgb(196, 43, 71),
  copper: rgb(184, 75, 25),
  ochre: rgb(145, 103, 25),
  olive: rgb(100, 118, 34),
  emerald: rgb(25, 121, 80),
  petrol: rgb(25, 118, 123),
  azure: rgb(26, 107, 171),
  cobalt: rgb(24, 75, 245),
  amethyst: rgb(117, 58, 201),
  berry: rgb(181, 41, 130),
  gray: rgb(102, 102, 102),
};

export const fallbackAppColor = workspaceColors.gray;

export function sameAppColor(a: AppColor, b: AppColor) {
  if (a.type === "color-oklch-hue") {
    return b.type === a.type && a.oklchHue === b.oklchHue;
  }
  return (
    b.type === a.type &&
    a.red === b.red &&
    a.green === b.green &&
    a.blue === b.blue &&
    (a.opacity ?? 1) === (b.opacity ?? 1)
  );
}

export function workspaceTint(color: AppColor) {
  return Object.entries(workspaceColors).find(([, candidate]) =>
    sameAppColor(color, candidate),
  )?.[0];
}

// Legacy hues and translucent custom colors blend with the current theme.
// For opaque RGB backgrounds choose the higher-contrast foreground.
export function appColorForeground(color: AppColor) {
  if (color.type !== "color-rgb" || (color.opacity ?? 1) !== 1) return;
  function linear(channel: number) {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }
  const luminance =
    0.2126 * linear(color.red) +
    0.7152 * linear(color.green) +
    0.0722 * linear(color.blue);
  return luminance > 0.179 ? "black" : "white";
}
