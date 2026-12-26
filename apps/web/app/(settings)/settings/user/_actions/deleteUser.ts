"use server";

import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { deleteUser as removeUser } from "@schornio/aibox-realtime/documents/database/accessChanges";
import { getCurrentUser } from "@schornio/aibox-package-database/user/getCurrentUser";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { saveCreateSupabaseServiceRoleClient } from "@/lib/supabase/saveCreateSupabaseServiceRoleClient";
import { serverActionClient } from "@/lib/serverActionClient";
import { z } from "zod";

export const deleteUser = serverActionClient
  .inputSchema(z.object({ userId: z.uuid() }))
  .action(async ({ parsedInput: { userId } }) => {
    const supabaseServiceRole = await saveCreateSupabaseServiceRoleClient();
    const supabase = await createSupabaseServerClient();
    const actor = await getCurrentUser({ supabaseAuth: supabase.auth });
    await removeUser(userId, { actorId: actor.id, supabaseServiceRole });
    revalidatePath("/", "layout");
    redirect("/settings/user");
  });
