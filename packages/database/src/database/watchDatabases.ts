import { REALTIME_SUBSCRIBE_STATES } from "@supabase/supabase-js";
import type { SupabaseClient } from "../_shared/_types.ts";

/** Server-only. A database ID invalidates that database. No ID means that
 * access may have changed anywhere, null suspends delivery until rejoined.
 * The internal feed contains no rows or credentials and never reaches Yjs. */
export function watchDatabases(
  { supabaseServiceRole }: { supabaseServiceRole: SupabaseClient },
  changed: (databaseId?: string | null) => void,
) {
  let stopped = false;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  let current: ReturnType<SupabaseClient["channel"]> | undefined;
  function connect() {
    const channel = supabaseServiceRole.channel("database-notifications", {
      config: { postgres_changes_options: { wait: true } },
    });
    current = channel;
    const failed = () => {
      if (stopped || current !== channel) return;
      current = undefined;
      changed(null);
      // A server-side channel close need not close the underlying socket.
      // Re-create the binding on failure and reconcile missed events on join.
      // The client reuses channels by topic until removal completes.
      void supabaseServiceRole
        .removeChannel(channel)
        .catch(() => undefined)
        .then(() => {
          if (stopped) return;
          retry = setTimeout(
            connect,
            Math.min(30_000, 1_000 * 2 ** failures++),
          );
          retry.unref();
        });
    };
    channel
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "database_notifications" },
        (event) => {
          if (stopped || current !== channel) return;
          const id = event.eventType !== "DELETE" && event.new.database_id;
          changed(typeof id === "string" ? id : undefined);
        },
      )
      .on("system", {}, (message) => {
        if (message.status === "error") failed();
      })
      .subscribe((status) => {
        if (stopped || current !== channel) return;
        if (status !== REALTIME_SUBSCRIBE_STATES.SUBSCRIBED) return failed();
        failures = 0;
        changed();
      });
  }
  connect();
  return async () => {
    stopped = true;
    clearTimeout(retry);
    if (current) await supabaseServiceRole.removeChannel(current);
  };
}
