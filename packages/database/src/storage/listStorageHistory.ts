import type { SupabaseClient } from "../_shared/_types.ts";
import type { Storage, StorageHistoryEntry } from "./_types.ts";
import type { UserClaims } from "../auth/_types.ts";
import { requireStorageAccess } from "./requireStorageAccess.ts";
import { validateStoragePath } from "./validatePath.ts";

export async function listStorageHistory(
  storage: Storage,
  {
    path,
    supabase,
    createServiceClient,
    authenticatedClaims,
  }: {
    path?: string;
    supabase: SupabaseClient;
    createServiceClient: () => SupabaseClient;
    authenticatedClaims?: UserClaims;
  },
): Promise<StorageHistoryEntry[]> {
  if (storage.type !== "documentRepository")
    throw new Error("REPOSITORY_REQUIRED");
  await requireStorageAccess(storage, "write", {
    supabase,
    authenticatedClaims,
  });
  const file = path === undefined ? undefined : validateStoragePath(path);
  const service = createServiceClient();
  const result: StorageHistoryEntry[] = [];
  for (let offset = 0; ; offset += 500) {
    const query = service
      .from("repository_file_versions")
      .select(
        "entry_id,path,parts,size,user_name,agent_name,removed_by_name,removed_by_agent_name,created_at,trashed_at",
      )
      .is("pending_source", null)
      .is("pending_import_id", null)
      .eq("repository_id", storage.documentRepositoryId);
    const { data, error } = await (
      file
        ? query
            .eq("path", file)
            .is("trash_id", null)
            .order("created_at", { ascending: false })
        : query
            .eq("is_trash_entry", true)
            .gt(
              "trashed_at",
              new Date(Date.now() - 30 * 86400000).toISOString(),
            )
            .order("trashed_at", { ascending: false })
    )
      .order("id")
      .range(offset, offset + 499);
    if (error || !data) throw new Error("FILE_HISTORY_UNAVAILABLE");
    for (const entry of data) {
      result.push({
        id: entry.entry_id,
        path: entry.path,
        current: entry.parts === null,
        size: entry.size,
        userName: file ? entry.user_name : entry.removed_by_name,
        agentName: file ? entry.agent_name : entry.removed_by_agent_name,
        createdAtISO: entry.trashed_at ?? entry.created_at,
        expiresAtISO: entry.trashed_at
          ? new Date(Date.parse(entry.trashed_at) + 30 * 86400000).toISOString()
          : null,
      });
    }
    if (data.length < 500) return result;
  }
}
