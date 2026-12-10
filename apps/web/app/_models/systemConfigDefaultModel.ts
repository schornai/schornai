import { cacheTag } from "next/cache";
import { createSupabaseAnonClient } from "@/lib/supabase/createSupabaseAnonClient";
import { getDefaultModel } from "@schornio/aibox-package-database/config/getDefaultModel";
export async function getSystemConfigDefaultModel() {
  "use cache: private";
  cacheTag("systemConfigDefaultModel");
  return getDefaultModel({ supabase: createSupabaseAnonClient() });
}
