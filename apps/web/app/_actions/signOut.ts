"use server";

import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { notifyDatabaseChange } from "@schornio/aibox-realtime/documents/database/notifyDatabaseChange";
import { serverActionClient } from "@/lib/serverActionClient";

export const signOut = serverActionClient.action(async () => {
  const supabase = await createSupabaseServerClient();
  // Supabase also reports success when there was no session to revoke.
  const user = await supabase.auth.getUser().then(
    ({ data }) => data.user,
    () => null,
  );
  const { error } = await supabase.auth.signOut();
  if (user && !error) await notifyDatabaseChange();
});
