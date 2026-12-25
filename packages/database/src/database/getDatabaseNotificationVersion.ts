import type { SupabaseClient } from "../_shared/_types.ts";
import { z } from "zod";

const uuid = z.uuid().toLowerCase();
const markers = z
  .array(z.object({ database_id: uuid.nullable(), generation: uuid }))
  .max(2);

/** Server-only. Authorize the requested database before reading these markers.
 * They include private changes. Never send them to subscribers or use them
 * to grant access. Recheck the user's own projection when they change. */
export async function getDatabaseNotificationVersion(
  databaseId: string,
  { supabaseServiceRole }: { supabaseServiceRole: SupabaseClient },
): Promise<string> {
  try {
    const id = uuid.parse(databaseId);
    const { data, error } = await supabaseServiceRole
      .from("database_notifications")
      .select("database_id,generation")
      .or(`database_id.is.null,database_id.eq.${id}`)
      .abortSignal(AbortSignal.timeout(2_000));
    if (error) throw error;

    // Either marker may not exist until the first change in its scope.
    // Keep the global and database positions stable regardless of row order.
    const generations = new Map<string | null, string>();
    for (const { database_id, generation } of markers.parse(data)) {
      if (
        (database_id !== null && database_id !== id) ||
        generations.has(database_id)
      )
        throw new Error("Unexpected notification scope");
      generations.set(database_id, generation);
    }
    return `${generations.get(null) ?? ""}.${generations.get(id) ?? ""}`;
  } catch {
    throw new Error("DATABASE_NOTIFICATION_UNAVAILABLE");
  }
}
