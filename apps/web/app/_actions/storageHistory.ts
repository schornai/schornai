"use server";

import { z } from "zod/mini";
import { serverActionClient } from "@/lib/serverActionClient";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/createSupabaseServiceRoleClient";
import { storageSchema } from "@schornio/aibox-package-database/storage/_schemas";
import { validateStoragePath } from "@schornio/aibox-package-database/storage/validatePath";
import { listStorageHistory } from "@schornio/aibox-package-database/storage/listStorageHistory";

export const storageHistory = serverActionClient
  .inputSchema(
    z.object({ storage: storageSchema, path: z.optional(z.string()) }),
  )
  .action(async ({ parsedInput: { storage, path } }) => {
    if (storage.type !== "documentRepository")
      throw new Error("INVALID_STORAGE");
    const entries = await listStorageHistory(storage, {
      path: path === undefined ? undefined : validateStoragePath(path),
      supabase: await createSupabaseServerClient(),
      createServiceClient: createSupabaseServiceRoleClient,
    });
    return { entries };
  });
