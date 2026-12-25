import { appColorSchema, appIconSchema } from "../_shared/_schema.ts";
import type { SupabaseClient } from "../_shared/_types.ts";

// Use the caller's client. Tool descriptions do not need the
// other agents' prompts, connections or role configurations.
export async function getAgentChoices({
  supabase,
  workspaceId,
  abortSignal,
}: {
  supabase: SupabaseClient;
  workspaceId?: string;
  abortSignal?: AbortSignal;
}) {
  const query = supabase
    .from("chatbots")
    .select(
      "id, name, description, workspaceId:organization_id, icon:config->icon, color:config->color",
    )
    .order("name");
  if (workspaceId) query.eq("organization_id", workspaceId);
  if (abortSignal) query.abortSignal(abortSignal);
  const { data } = await query.throwOnError();
  return data.map(({ icon, color, ...agent }) => ({
    ...agent,
    icon: appIconSchema.safeParse(icon).data,
    color: appColorSchema.safeParse(color).data,
  }));
}
