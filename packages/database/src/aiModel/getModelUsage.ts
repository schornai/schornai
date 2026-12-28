import type { SupabaseClient } from "../_shared/_types.ts";
import { canonicalOllamaName } from "./canonicalOllamaName.ts";
import { getAIModelById } from "./getAIModelById.ts";
import { z } from "zod/v4";

// Read just the references. Loading a full legacy agent can trigger migration.
const agentReferences = z.object({
  legacy: z
    .object({
      roles: z.array(z.object({ model: z.object({ id: z.string() }) })),
      supervisorModel: z
        .object({ model: z.object({ id: z.string() }) })
        .nullish(),
    })
    .nullish(),
  model: z.string().nullish(),
  overrides: z
    .array(z.object({ modelIdentifierOverride: z.string().nullish() }))
    .nullish(),
});

/** Global admins only. Never return the underlying agent or repository configurations. */
export async function getModelUsage(
  id: string,
  { supabase }: { supabase: SupabaseClient },
) {
  const model = await getAIModelById(id, { supabase });
  if (!("ollamaIdentifier" in model.config))
    throw new Error("INVALID_LOCAL_MODEL");
  const name = canonicalOllamaName(model.identifier);
  const references = (other?: string | null) =>
    !!other && canonicalOllamaName(other) === name;
  const agents: string[] = [];
  const indexes: string[] = [];
  const size = 500;
  for (let offset = 0; ; offset += size) {
    const { data } = await supabase
      .from("chatbots")
      .select(
        "name,model:config->>modelIdentifier,overrides:config->roles,legacy:roles",
      )
      .order("id")
      .range(offset, offset + size - 1)
      .throwOnError();
    for (const row of data) {
      const current = agentReferences.parse({
        ...row,
        legacy: row.model == null ? row.legacy : null,
      });
      if (
        references(current.model) ||
        current.overrides?.some((role) =>
          references(role.modelIdentifierOverride),
        ) ||
        current.legacy?.supervisorModel?.model.id === id ||
        current.legacy?.roles.some((role) => role.model.id === id)
      )
        agents.push(row.name);
    }
    if (data.length < size) break;
  }
  for (let offset = 0; ; offset += size) {
    const { data } = await supabase
      .from("databases")
      .select(
        "name,model:config->index->embedding->>modelIdentifier,legacy:config->embedding->model->>id",
      )
      .order("id")
      .range(offset, offset + size - 1)
      .throwOnError();
    for (const row of data)
      if (references(row.model) || row.legacy === id) indexes.push(row.name);
    if (data.length < size) break;
  }
  return { agents, indexes };
}
