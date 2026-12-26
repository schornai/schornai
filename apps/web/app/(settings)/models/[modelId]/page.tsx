import { ModelEditor } from "../_components/ModelEditor";
import { getModelCatalog } from "../../../_models/getModelCatalog";
import { getModelUsage } from "@schornio/aibox-package-database/aiModel/getModelUsage";
import { notFound } from "next/navigation";
import { saveCreateSupabaseServiceRoleClient } from "@/lib/supabase/saveCreateSupabaseServiceRoleClient";

export default async function Page({
  params,
}: {
  params: Promise<{ modelId: string }>;
}) {
  const [{ modelId }, { models, readOnly, ollama }] = await Promise.all([
    params,
    getModelCatalog(),
  ]);
  const model = models.find((item) => item.id === modelId);
  if (!model) notFound();
  const usage =
    !readOnly &&
    ollama?.enabled &&
    !ollama.offline &&
    model.ollama?.digest &&
    (model.ollama.availability === "available" ||
      model.ollama.availability === "unsupported")
      ? await getModelUsage(model.id, {
          supabase: await saveCreateSupabaseServiceRoleClient(),
        })
      : undefined;
  return <ModelEditor model={{ ...model, usage }} readOnly={readOnly} />;
}
