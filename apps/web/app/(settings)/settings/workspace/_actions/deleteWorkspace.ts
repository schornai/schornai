"use server";

import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { deleteWorkspace as removeWorkspace } from "@schornio/aibox-realtime/documents/database/accessChanges";
import { getCurrentUser } from "@schornio/aibox-package-database/user/getCurrentUser";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { saveCreateSupabaseServiceRoleClient } from "@/lib/supabase/saveCreateSupabaseServiceRoleClient";
import { serverActionClient } from "@/lib/serverActionClient";
import { z } from "zod";

export const deleteWorkspace = serverActionClient
  .inputSchema(z.object({ workspaceId: z.string().min(1) }))
  .action(async ({ parsedInput: { workspaceId } }) => {
    const supabaseServiceRole = await saveCreateSupabaseServiceRoleClient();
    const supabase = await createSupabaseServerClient();
    const actor = await getCurrentUser({ supabaseAuth: supabase.auth });
    await removeWorkspace(workspaceId, {
      actorId: actor.id,
      supabaseServiceRole,
    });
    revalidatePath("/", "layout");
    redirect("/settings/workspace");
  });
