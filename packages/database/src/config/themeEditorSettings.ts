import { z } from "zod";
import {
  themeSettingsSchema,
  welcomeMessageSettingsSchema,
} from "./themeSettings.ts";
import { accessMessageSchema } from "./accessMessage.ts";

export function themeDefaultLanguages({
  theme,
  welcomeMessage,
  accessMessage,
}: ThemeEditorSettings) {
  return {
    accessMessage: Object.keys(accessMessage)[0],
    logo: Object.keys(theme.logo ?? {})[0],
    welcomeMessage: Object.keys(welcomeMessage)[0],
  };
}

// All three settings are stored as JSON text. Their readers use the first
// variant as fallback, including for settings written before the star existed.
export function withDefaultLanguage<T>(
  variants: Record<string, T>,
  language: string | undefined,
): Record<string, T> {
  if (
    !language ||
    !Object.hasOwn(variants, language) ||
    Object.keys(variants)[0] === language
  )
    return variants;
  return { [language]: variants[language]!, ...variants };
}

const language = z.string().min(1);
export const themeEditorSettingsSchema = z
  .object({
    theme: themeSettingsSchema,
    welcomeMessage: welcomeMessageSettingsSchema.shape.localized,
    accessMessage: accessMessageSchema.shape.localized,
    defaultLanguages: z
      .strictObject({
        logo: language.optional(),
        welcomeMessage: language.optional(),
        accessMessage: language.optional(),
      })
      .optional(),
  })
  .superRefine(
    ({ theme, welcomeMessage, accessMessage, defaultLanguages }, context) => {
      if (!defaultLanguages) return;
      const variants = {
        logo: theme.logo ?? {},
        welcomeMessage,
        accessMessage,
      };
      for (const key of ["logo", "welcomeMessage", "accessMessage"] as const) {
        const selected = defaultLanguages[key];
        if (selected === undefined) continue;
        if (
          !Object.hasOwn(variants[key], selected) ||
          (key === "welcomeMessage" && !welcomeMessage[selected]?.trim())
        ) {
          context.addIssue({
            code: "custom",
            path: ["defaultLanguages", key],
            message: "Select an existing, non-empty language variant.",
          });
        }
      }
    },
  );
export type ThemeEditorSettings = z.infer<typeof themeEditorSettingsSchema>;
