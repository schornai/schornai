"use server";

import { getWorkspaceAdminContext } from "@/lib/supabase/getWorkspaceAdminContext";
import { revalidatePath } from "next/cache";
import { serverActionClient } from "@/lib/serverActionClient";
import { updateWorkspaceDocumentation } from "@schornio/aibox-realtime/documents/database/accessChanges";
import { z } from "zod/mini";

export const updateDocs = serverActionClient
  .inputSchema(
    z.object({
      docs: z._default(z.string(), ""),
      workspaceId: z.string(),
    }),
  )
  .action(async ({ parsedInput: { docs, workspaceId } }) => {
    const { supabaseServiceRole } = await getWorkspaceAdminContext(workspaceId);
    await updateWorkspaceDocumentation(
      workspaceId,
      { documentation: docs },
      { supabaseServiceRole },
    );

    revalidatePath("/");
  });
