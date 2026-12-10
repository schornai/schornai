import type { SupabaseClient } from "../_shared/_types.ts";
import { getSystemConfig } from "./getSystemConfig.ts";
import { tryAsync } from "@schornio/aibox-package-utils/tryAsync";
import { trySync } from "@schornio/aibox-package-utils/trySync";
import { z } from "zod/mini";

const welcomeMessageSchema = z.object({
  localized: z.record(z.string(), z.string()),
});

export async function getWelcomeMessage({
  supabase,
}: {
  supabase: SupabaseClient;
}) {
  const { data: welcomeMessageConfigString } = await tryAsync(() =>
    getSystemConfig("welcomeMessage", { supabase }),
  );

  const { data: parsedWelcomeMessageConfig } = trySync(
    () => JSON.parse(welcomeMessageConfigString ?? "") as unknown,
  );
  const { data: welcomeMessageConfig } = welcomeMessageSchema.safeParse(
    parsedWelcomeMessageConfig,
  );

  return welcomeMessageConfig?.localized;
}
