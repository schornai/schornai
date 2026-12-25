"use server";

import { z } from "zod/mini";
import { revalidatePath } from "next/cache";
import { serverActionClient } from "@/lib/serverActionClient";
import { createSupabaseServerClient } from "@/lib/supabase/createSupabaseServerClient";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/createSupabaseServiceRoleClient";
import { storageSchema } from "@schornio/aibox-package-database/storage/_schemas";
import { validateStoragePath } from "@schornio/aibox-package-database/storage/validatePath";
import { restoreStorageHistory } from "@schornio/aibox-realtime/documents/storage/restoreStorageHistory";
import { getRealtimeServerToken } from "@schornio/aibox-realtime/server/getRealtimeServerToken";
import { ServerRealtimeWebsocketProvider } from "@schornio/aibox-realtime/server/ServerRealtimeWebsocketProvider";

export const storageRestore = serverActionClient
  .inputSchema(
    z.object({ storage: storageSchema, path: z.string(), id: z.uuid() }),
  )
  .action(async ({ parsedInput: { storage, path, id } }) => {
    if (storage.type !== "documentRepository")
      throw new Error("INVALID_STORAGE");
    const result = await restoreStorageHistory(storage, {
      id,
      path: validateStoragePath(path),
      supabase: await createSupabaseServerClient(),
      createServiceClient: createSupabaseServiceRoleClient,
      serverToken: getRealtimeServerToken(),
      websocketProvider: new ServerRealtimeWebsocketProvider(),
    });
    if (!result.conflict)
      revalidatePath(
        "/app/documents/[documentRepositoryId]/files/[[...path]]",
        "page",
      );
    return result;
  });
