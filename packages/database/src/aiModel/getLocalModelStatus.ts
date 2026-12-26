import type { SupabaseClient } from "../_shared/_types.ts";
import { getSystemConfig } from "../config/getSystemConfig.ts";
import { z } from "zod/v4";

const status = z.object({
  enabled: z.boolean(),
  offline: z.boolean(),
  warning: z
    .discriminatedUnion("kind", [
      z.object({ bundled: z.string(), kind: z.literal("unknown") }),
      z.object({
        bundled: z.string(),
        current: z.string(),
        kind: z.literal("older"),
      }),
    ])
    .optional(),
});

/** Last completed inventory. Rendering a page never starts provider discovery. */
export async function getLocalModelStatus({
  supabase,
}: {
  supabase: SupabaseClient;
}): Promise<z.infer<typeof status>> {
  const value = await getSystemConfig("localModelStatus", { supabase });
  if (value) return status.parse(JSON.parse(value));
  const enabled =
    process.env.OLLAMA_ENABLED !== "false" && !!process.env.OLLAMA_URL;
  return { enabled, offline: enabled };
}
