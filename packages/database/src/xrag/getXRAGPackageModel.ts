import { type XRAGOptions, getXRAGClaims } from "./authentication.ts";
import { canExportXRAGModel } from "./_modelAccess.ts";
import { getAIModelById } from "../aiModel/getAIModelById.ts";

/** Resolve a caller-readable local model for selection. The export resolves its installed files or published archive. */
export async function getXRAGPackageModel(
  id: string,
  options: Pick<XRAGOptions, "supabase" | "authenticated">,
  stage: "source" | "packaged" = "source",
) {
  const model = await getAIModelById(id, options);
  if (!canExportXRAGModel(model, await getXRAGClaims(options), stage))
    throw new Error("XRAG_MODEL_ARCHIVE_UNAVAILABLE");
  return model;
}
