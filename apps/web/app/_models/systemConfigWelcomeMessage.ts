import { createSupabaseAnonClient } from "@/lib/supabase/createSupabaseAnonClient";
import { getWelcomeMessage } from "@schornio/aibox-package-database/config/getWelcomeMessage";
export async function getSystemConfigWelcomeMessage() {
  return getWelcomeMessage({ supabase: createSupabaseAnonClient() });
}
