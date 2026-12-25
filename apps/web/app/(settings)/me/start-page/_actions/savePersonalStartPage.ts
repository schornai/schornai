"use server";

import { savePersonalStartPage as save } from "@schornio/aibox-package-database/config/savePersonalStartPage";
import { personalStartPageSchema } from "@schornio/aibox-package-database/config/startPage";
import { getCurrentUser } from "@schornio/aibox-package-database/user/getCurrentUser";
import { revalidatePath } from "next/cache";
import { serverActionClient } from "@/lib/serverActionClient";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";

export const savePersonalStartPage = serverActionClient
  .inputSchema(personalStartPageSchema)
  .action(async ({ parsedInput }) => {
    const supabase = await createSupabaseServerClient();
    const user = await getCurrentUser({ supabaseAuth: supabase.auth });
    await save(parsedInput, { supabase, userId: user.id });
    revalidatePath("/");
    revalidatePath("/me/start-page");
  });
