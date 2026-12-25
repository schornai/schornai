import { getStartPageSettings as readStartPageSettings } from "@schornio/aibox-package-database/config/getStartPageSettings";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";

export async function getStartPageSettings() {
  const supabase = await createSupabaseServerClient();
  return readStartPageSettings({ supabase });
}
