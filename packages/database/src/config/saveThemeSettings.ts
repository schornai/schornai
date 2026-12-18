import type { SupabaseClient } from "../_shared/_types.ts";
import {
  themeEditorSettingsSchema,
  type ThemeEditorSettings,
  withDefaultLanguage,
} from "./themeEditorSettings.ts";
import {
  normalizeThemeSettings,
  normalizeWelcomeMessage,
} from "./themeSettings.ts";
import { setSystemConfigs } from "./setSystemConfigs.ts";

/** Caller must authorize a global administrator before supplying the client. */
export async function saveThemeSettings(
  input: ThemeEditorSettings,
  options: { supabase: SupabaseClient },
) {
  const parsed = themeEditorSettingsSchema.parse(input);
  const defaults = parsed.defaultLanguages;
  const theme = normalizeThemeSettings(parsed.theme);
  if (theme.logo) theme.logo = withDefaultLanguage(theme.logo, defaults?.logo);
  await setSystemConfigs(
    {
      theme: JSON.stringify(theme),
      welcomeMessage: JSON.stringify({
        localized: withDefaultLanguage(
          normalizeWelcomeMessage(parsed.welcomeMessage),
          defaults?.welcomeMessage,
        ),
      }),
      accessMessage: JSON.stringify({
        localized: withDefaultLanguage(
          parsed.accessMessage,
          defaults?.accessMessage,
        ),
      }),
    },
    options,
  );
}
