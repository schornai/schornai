import type { SupabaseClient } from "../_shared/_types.ts";
import { isAdmin } from "./isAdmin.ts";

export async function ensureAdmin({ supabase }: { supabase: SupabaseClient }) {
  const admin = await isAdmin({ supabase });
  if (!admin) {
    throw new Error("User is not an admin");
  }
}
