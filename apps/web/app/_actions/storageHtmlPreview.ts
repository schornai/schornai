"use server";

import { z } from "zod/mini";
import { storageSchema } from "@schornio/aibox-package-database/storage/_schemas";
import { serverActionClient } from "@/lib/serverActionClient";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { openHtmlPreview } from "@/lib/htmlPreview";

export const storageHtmlPreview = serverActionClient
  .inputSchema(
    z.object({
      storage: storageSchema,
      path: z.string().check(z.maxLength(1024)),
    }),
  )
  .action(async ({ parsedInput: { storage, path } }) => {
    if (storage.type !== "documentRepository")
      throw new Error("INVALID_STORAGE");
    return openHtmlPreview(storage, path, await createSupabaseServerClient());
  });
