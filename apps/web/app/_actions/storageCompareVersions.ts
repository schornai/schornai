"use server";

import { z } from "zod/mini";
import { serverActionClient } from "@/lib/serverActionClient";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/createSupabaseServiceRoleClient";
import { storageSchema } from "@schornio/aibox-package-database/storage/_schemas";
import { compareStorageVersions } from "@schornio/aibox-package-database/storage/compareStorageVersions";
import { validateStoragePath } from "@schornio/aibox-package-database/storage/validatePath";

export const storageCompareVersions = serverActionClient
  .inputSchema(
    z.object({
      storage: storageSchema,
      path: z.string(),
      fromId: z.uuid(),
      toId: z.uuid(),
      currentCreatedAtISO: z.optional(z.iso.datetime({ offset: true })),
    }),
  )
  .action(async ({ parsedInput: { storage, path, ...selection } }) => {
    if (storage.type !== "documentRepository")
      throw new Error("INVALID_STORAGE");
    return compareStorageVersions(storage, {
      ...selection,
      path: validateStoragePath(path),
      supabase: await createSupabaseServerClient(),
      createServiceClient: createSupabaseServiceRoleClient,
    });
  });
