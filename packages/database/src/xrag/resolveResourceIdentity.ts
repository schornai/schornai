import { importedResourceId } from "xrag/identity";
import type { XRAGResource } from "xrag/schema";
import type { SupabaseClient } from "../_shared/_types.ts";

/** Server-only; caller must authorize the target workspace before using this lookup. */
export async function resolveResourceIdentity(
  kind: XRAGResource["resourceType"],
  originId: string,
  workspaceId: string,
  {
    supabase,
    requireExisting,
  }: { supabase: SupabaseClient; requireExisting?: boolean },
) {
  const { data, error } = await supabase
    .from("xrag_resource_origins")
    .select("local_id")
    .eq("workspace_id", workspaceId)
    .eq("kind", kind)
    .eq("origin_id", originId)
    .maybeSingle();
  if (error) throw new Error("XRAG_IDENTITY_FAILED");
  // An imported object's deterministic local ID survives a global ID change.
  // It cannot prove the identity of a dependency omitted from the package.
  if (requireExisting && !data) throw new Error("XRAG_REFERENCE_UNAVAILABLE");
  const localId =
    data?.local_id ?? importedResourceId(workspaceId, kind, originId);
  if (kind === "agent" || kind === "automation" || kind === "database")
    return { localId, identifier: localId };
  const saved = await supabase
    .from(kind === "transcriber" ? "transcribers" : "databases")
    .select("config")
    .eq("id", localId)
    .eq("organization_id", workspaceId)
    .maybeSingle();
  if (saved.error) throw new Error("XRAG_IDENTITY_FAILED");
  const config = saved.data?.config;
  const identifier =
    config &&
    typeof config === "object" &&
    !Array.isArray(config) &&
    typeof config.identifier === "string" &&
    config.identifier
      ? config.identifier
      : localId;
  return { localId, identifier };
}
