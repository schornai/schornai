import { REALTIME_SUBSCRIBE_STATES } from "@supabase/supabase-js";
import type { SupabaseClient } from "../_shared/_types.ts";

/** Server-only revision feed. Subscribers must independently authorize each
 * listener. On reconnect, invalidate all open views to recover missed changes. */
export function watchDatabases(
  { supabaseServiceRole }: { supabaseServiceRole: SupabaseClient },
  changed: (id?: string) => void,
) {
  const channel = supabaseServiceRole
    .channel("workspace-database-changes")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "database_revisions" },
      (event) => {
        if (event.eventType === "UPDATE") changed(event.new.id);
        if (event.eventType === "DELETE") changed(event.old.id);
      },
    )
    .subscribe((status) => {
      if (status === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED) changed();
    });
  return async () => {
    await supabaseServiceRole.removeChannel(channel);
  };
}
