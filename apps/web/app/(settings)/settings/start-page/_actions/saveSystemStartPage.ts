"use server";

import { saveSystemStartPage as save } from "@schornio/aibox-package-database/config/saveSystemStartPage";
import { systemStartPageSchema } from "@schornio/aibox-package-database/config/startPage";
import { revalidatePath } from "next/cache";
import { serverActionClient } from "@/lib/serverActionClient";
import { saveCreateSupabaseServiceRoleClient } from "@/lib/supabase/saveCreateSupabaseServiceRoleClient";

export const saveSystemStartPage = serverActionClient
  .inputSchema(systemStartPageSchema)
  .action(async ({ parsedInput }) => {
    const supabase = await saveCreateSupabaseServiceRoleClient();
    await save(parsedInput, { supabase });
    revalidatePath("/");
    revalidatePath("/me/start-page");
    revalidatePath("/settings/start-page");
  });
