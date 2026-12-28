"use server";

import { manageLocalModels } from "@schornio/aibox-realtime/server/manageLocalModels";
import { revalidatePath } from "next/cache";
import { saveCreateSupabaseServiceRoleClient } from "@/lib/supabase/saveCreateSupabaseServiceRoleClient";
import { serverActionClient } from "@/lib/serverActionClient";
import { z } from "zod";

export const refreshOllamaModels = serverActionClient
  .inputSchema(z.strictObject({}))
  .action(async () => {
    await saveCreateSupabaseServiceRoleClient();
    try {
      await manageLocalModels({ action: "refresh-local-models" });
    } finally {
      // Discovery also records an offline status when Ollama cannot be reached.
      revalidatePath("/", "layout");
    }
  });
