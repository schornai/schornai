"use server";

import { deleteDatabaseViewSchema } from "@schornio/aibox-package-database/database/views";
import { getDatabaseContext } from "../../../../../_models/getDatabaseContext";
import { revalidatePath } from "next/cache";
import { deleteDatabaseView as run } from "@schornio/aibox-package-database/database/deleteDatabaseView";
import { serverActionClient } from "@/lib/serverActionClient";

export const deleteDatabaseView = serverActionClient
  .inputSchema(deleteDatabaseViewSchema)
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
