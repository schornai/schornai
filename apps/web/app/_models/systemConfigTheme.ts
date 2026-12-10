import { createSupabaseAnonClient } from "@/lib/supabase/createSupabaseAnonClient";
import { getInstanceTheme } from "@schornio/aibox-package-database/config/getInstanceTheme";
export type { Theme } from "@/lib/theme";
export async function getSystemConfigTheme() {
  return getInstanceTheme({ supabase: createSupabaseAnonClient() });
}
