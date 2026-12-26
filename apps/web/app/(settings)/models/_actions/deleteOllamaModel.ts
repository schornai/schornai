"use server";

import { manageLocalModels } from "@schornio/aibox-realtime/server/manageLocalModels";
import { revalidatePath } from "next/cache";
import { saveCreateSupabaseServiceRoleClient } from "@/lib/supabase/saveCreateSupabaseServiceRoleClient";
import { serverActionClient } from "@/lib/serverActionClient";
import { z } from "zod";

export const deleteOllamaModel = serverActionClient
  .inputSchema(
    z.strictObject({ digest: z.string().min(1), id: z.string().min(1) }),
  )
  .action(async ({ parsedInput }) => {
    await saveCreateSupabaseServiceRoleClient();
    try {
      await manageLocalModels({ action: "delete-local-model", ...parsedInput });
    } finally {
      revalidatePath("/", "layout");
    }
    return { id: parsedInput.id };
  });
