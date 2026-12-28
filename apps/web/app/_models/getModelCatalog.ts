import { canAdministerWorkspaces } from "./canAdministerWorkspaces";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { getAIModels } from "@schornio/aibox-package-database/aiModel/getAIModels";
import { getLocalModelStatus } from "@schornio/aibox-package-database/aiModel/getLocalModelStatus";
import { getWorkspaceClaims } from "./getWorkspaceClaims";
import { notFound } from "next/navigation";
import { toModelSummary } from "../(settings)/models/modelSummary";

export async function getModelCatalog() {
  const access = await getWorkspaceClaims();
  if (!canAdministerWorkspaces(access)) notFound();
  const supabase = await createSupabaseServerClient();
  const [models, ollama] = await Promise.all([
    getAIModels({ includeUnavailable: true, supabase }),
    access.isAdmin ? getLocalModelStatus({ supabase }) : undefined,
  ]);
  return {
    models: models
      .filter(
        (model) =>
          !(
            "availability" in model.config &&
            model.config.availability === "missing"
          ),
      )
      .map((model) =>
        toModelSummary(model, { includeConnectionDetails: access.isAdmin }),
      ),
    ollama,
    readOnly: !access.isAdmin,
  };
}
