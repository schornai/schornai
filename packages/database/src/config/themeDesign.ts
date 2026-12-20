import { z } from "zod/mini";

export const baseColors = [
  "neutral",
  "slate",
  "gray",
  "zinc",
  "stone",
] as const;
export const cornerRadii = [0, 4, 8, 12, 16] as const;
export const bodyFonts = [
  "inter",
  "geist",
  "dm-sans",
  "manrope",
  "system",
] as const;
export const headingFonts = [
  "body",
  "merriweather",
  "lora",
  "playfair-display",
] as const;
export const primaryColorSchema = z
  .string()
  .check(z.regex(/^#[0-9a-fA-F]{6}$/), z.toLowerCase());
export const themeDesignSchema = z.strictObject({
  base: z.enum(baseColors),
  font: z.enum(bodyFonts),
  heading: z.enum(headingFonts),
  primary: primaryColorSchema,
  radius: z.literal(cornerRadii),
});

export type ThemeDesign = z.infer<typeof themeDesignSchema>;

// Persist the five values, so editing one never loses other preset choices.
export const defaultDesign: ThemeDesign = {
  base: "slate",
  font: "inter",
  heading: "merriweather",
  primary: "#184bf5",
  radius: 8,
};

export const designPresets = [
  { design: defaultDesign, id: "schorn" },
  {
    design: {
      base: "neutral",
      font: "geist",
      heading: "body",
      primary: "#000000",
      radius: 4,
    },
    id: "minimal",
  },
  {
    design: {
      base: "zinc",
      font: "manrope",
      heading: "body",
      primary: "#7c3aed",
      radius: 12,
    },
    id: "modern",
  },
  {
    design: {
      base: "stone",
      font: "inter",
      heading: "playfair-display",
      primary: "#881337",
      radius: 8,
    },
    id: "elegant",
  },
  {
    design: {
      base: "stone",
      font: "dm-sans",
      heading: "lora",
      primary: "#047857",
      radius: 16,
    },
    id: "nature",
  },
  {
    design: {
      base: "gray",
      font: "inter",
      heading: "body",
      primary: "#1e3a8a",
      radius: 4,
    },
    id: "business",
  },
] as const satisfies readonly { design: ThemeDesign; id: string }[];

export function designPresetId(design: ThemeDesign = defaultDesign) {
  return designPresets.find(
    ({ design: preset }) =>
      preset.primary === design.primary.toLowerCase() &&
      preset.base === design.base &&
      preset.font === design.font &&
      preset.heading === design.heading &&
      preset.radius === design.radius,
  )?.id;
}
