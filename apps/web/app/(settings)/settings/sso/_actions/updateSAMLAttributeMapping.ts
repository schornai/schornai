"use server";
import { revalidatePath } from "next/cache";
import { samlMappingSchema } from "@schornio/aibox-package-database/sso/_schemas";
import { saveGetSupabaseServiceRoleConfig } from "@/lib/supabase/saveGetSupabaseServiceRoleConfig";
import { saveSSOAttributeMapping } from "@schornio/aibox-realtime/documents/database/accessChanges";
import { serverActionClient } from "@/lib/serverActionClient";
export const updateSAMLAttributeMapping = serverActionClient
  .inputSchema(samlMappingSchema)
  .action(async ({ parsedInput }) => {
    await saveSSOAttributeMapping(parsedInput, {
      supabaseServiceRoleConfig: await saveGetSupabaseServiceRoleConfig(),
    });
    revalidatePath("/");
  });
