import {
  type XRAGOptions,
  getXRAGClaims,
  getXRAGUserId,
} from "./authentication.ts";
import { getAuthorizedResource } from "./getAuthorizedResource.ts";
import { getWorkerClaims } from "../auth/getWorkerClaims.ts";
import { getXRAGPackageModel } from "./getXRAGPackageModel.ts";
import { packageObjectSchema } from "./packageSchema.ts";
import { requirePlatformAccess } from "../mcp/platformAccess.ts";
import { xragExportJobSchema } from "./cancelXRAGExport.ts";
import { z } from "zod";

export async function getXRAGExportDownload(
  input: { jobId: string },
  options: XRAGOptions,
) {
  const { jobId } = xragExportJobSchema.parse(input);
  const claims = await getXRAGClaims(options);
  requirePlatformAccess(claims, "admin", "workspace");
  const userId = await getXRAGUserId(options);
  const result = await options.supabaseServiceRole
    .from("xrag_export_jobs")
    .select("name,object_path,selections,updated_at")
    .eq("id", jobId)
    .eq("user_id", userId)
    .eq("state", "finished")
    .single();
  if (
    result.error ||
    !result.data?.object_path ||
    Date.now() - Date.parse(result.data.updated_at) >= 72 * 3600_000
  )
    throw new Error("XRAG_EXPORT_FAILED");
  const databaseWorkspaces = new Set<string>();
  let privateModel = false;
  for (const selection of z
    .array(packageObjectSchema.strip())
    .parse(result.data.selections)) {
    if (selection.kind === "model") {
      const model = await getXRAGPackageModel(
        selection.id,
        options,
        "packaged",
      );
      if ("discovered" in model.config && model.config.discovered)
        privateModel = true;
    } else {
      const object = await getAuthorizedResource(
        selection.kind,
        selection.id,
        options,
      );
      if (selection.kind === "database")
        databaseWorkspaces.add(object.workspaceId);
    }
  }
  // The archive may contain private rows or model weights. Recheck live
  // roles before issuing a new signed link.
  if (databaseWorkspaces.size || privateModel) {
    const current = await getWorkerClaims(userId, claims, options);
    if (privateModel) requirePlatformAccess(current, "admin", "admin");
    for (const workspace of databaseWorkspaces)
      requirePlatformAccess(current, "admin", "workspace", workspace);
  }
  const { data, error } = await options.supabaseServiceRole.storage
    .from("xrag-exports")
    .createSignedUrl(result.data.object_path, 600, {
      download: result.data.name,
    });
  if (error || !data) throw new Error("XRAG_EXPORT_FAILED");
  return { name: result.data.name, url: data.signedUrl };
}
