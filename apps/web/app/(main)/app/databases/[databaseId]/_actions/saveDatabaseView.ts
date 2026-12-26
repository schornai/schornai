"use server";

import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { revalidatePath } from "next/cache";
import { saveDatabaseView as run } from "@schornio/aibox-package-database/database/saveDatabaseView";
import { saveDatabaseViewSchema } from "@schornio/aibox-package-database/database/views";
import { serverActionClient } from "@/lib/serverActionClient";

export const saveDatabaseView = serverActionClient
  .inputSchema(saveDatabaseViewSchema)
  .action(async ({ parsedInput }) => {
    const result = await run(
      parsedInput,
      await getDatabaseContext(
        { databaseId: parsedInput.databaseId },
        "workspace",
      ),
    );
    revalidatePath(`/app/databases/${parsedInput.databaseId}`);
    return result;
  });
