import {
  getDatabaseDocumentName,
  parseDatabaseDocumentName,
} from "@schornio/aibox-database/database/_realtime";
import type { Extension } from "@hocuspocus/server";
import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";
import { getDatabaseUpdates } from "../documents/database/_schema.ts";
import { watchDatabases } from "@schornio/aibox-database/database/watchDatabases";

/** Every server observes committed changes, including those from MCP. The room
 * carries a read-only invalidation signal; content stays behind workspace RLS. */
export function createDatabaseExtension(options: {
  supabaseServiceRole: SupabaseClient;
}): Extension {
  let stop: ReturnType<typeof watchDatabases> | undefined;
  return {
    async onDestroy() {
      await stop?.();
    },
    onListen({ instance }) {
      stop = watchDatabases(options, (id) => {
        const names = id
          ? [getDatabaseDocumentName(id)]
          : instance.documents.keys();
        for (const name of names) {
          const doc = instance.documents.get(name);
          if (doc && parseDatabaseDocumentName(name))
            getDatabaseUpdates(doc).set("revision", crypto.randomUUID());
        }
      });
      return Promise.resolve();
    },
  };
}
