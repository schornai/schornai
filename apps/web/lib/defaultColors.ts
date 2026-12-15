import {
  fallbackAppColor,
  workspaceColors,
} from "@schornio/aibox-package-ui/lib/app-colors";
import type { Theme } from "./theme";
import { pickRandom } from "@schornio/aibox-package-utils/pickRandom";

export const defaultColors = Object.entries(workspaceColors).map(
  ([key, color]) => ({
    color,
    id: "default-color-" + key,
    name: "label" + key.charAt(0).toUpperCase() + key.slice(1),
  }),
);

export function initialAppColor(colors: Theme["colors"]) {
  return pickRandom(
    (colors ?? defaultColors).map(({ color }) => color),
    fallbackAppColor,
  );
}

export const legacyColors: NonNullable<Theme["colors"]> = [
  {
    color: {
      oklchHue: 30,
      type: "color-oklch-hue" as const,
    },
    id: "default-color-burnt-sienna",
    name: "Burnt Sienna",
  },
  {
    color: {
      oklchHue: 60,
      type: "color-oklch-hue" as const,
    },
    id: "default-color-zest",
    name: "Zest",
  },
  {
    color: {
      oklchHue: 100,
      type: "color-oklch-hue" as const,
    },
    id: "default-color-gold",
    name: "Gold",
  },
  {
    color: {
      oklchHue: 140,
      type: "color-oklch-hue" as const,
    },
    id: "default-color-fern",
    name: "Fern",
  },
  {
    color: {
      oklchHue: 180,
      type: "color-oklch-hue" as const,
    },
    id: "default-color-caribbean-green",
    name: "Caribbean Green",
  },
  {
    color: {
      oklchHue: 230,
      type: "color-oklch-hue" as const,
    },
    id: "default-color-cerulean",
    name: "Cerulean",
  },
  {
    color: {
      oklchHue: 290,
      type: "color-oklch-hue" as const,
    },
    id: "default-color-portage",
    name: "Portage",
  },
  {
    color: {
      oklchHue: 340,
      type: "color-oklch-hue" as const,
    },
    id: "default-color-orchid",
    name: "Orchid",
  },
];
