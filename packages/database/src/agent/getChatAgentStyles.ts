import { appColorSchema, appIconSchema } from "../_shared/_schema.ts";
import type { SupabaseClient } from "../_shared/_types.ts";

// Chat markers need the appearance of every visible target, including
// targets beyond the API's row limit. Leave names and descriptions to search.
export async function getChatAgentStyles({
  supabase,
  workspaceId,
}: {
  supabase: SupabaseClient;
  workspaceId?: string;
}) {
  const pageSize = 500;
  const styles = [];
  let after: string | undefined;
  for (;;) {
    const query = supabase
      .from("chatbots")
      .select("id, icon:config->icon, color:config->color")
      .order("id")
      .limit(pageSize);
    if (workspaceId) query.eq("organization_id", workspaceId);
    if (after) query.gt("id", after);
    const { data } = await query.throwOnError();
    for (const { id, icon, color } of data)
      styles.push({
        id,
        icon: appIconSchema.safeParse(icon).data,
        color: appColorSchema.safeParse(color).data,
      });
    if (data.length < pageSize) return styles;
    after = data.at(-1)!.id;
  }
}
